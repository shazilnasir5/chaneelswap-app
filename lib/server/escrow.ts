// Escrow ledger service (Phase 2 Stage B) — SERVER ONLY.
//
// Reference model (hidden_files/reference_payment_audit.md):
// buyer tops up a USD balance, Buy debits price + buyer-pays
// tier fee into a hold, seller has 24h to invite the agent,
// 7-day inspection, completion pays the fee to the platform
// and the price into the seller's pending-payout bucket,
// seller balance is credited 7 days after completion.
// Pre-completion cancel/dispute refunds price + fee to the
// buyer balance; after completion sales are final.
//
// Every money move goes through the ledger_move() SQL RPC:
// balanced ledger_entries + wallet buckets in one transaction,
// deterministic idempotency keys, so route/cron/webhook
// retries never double-move money. Deal transitions are
// status-guarded updates with history + notification rows;
// money legs are (re)applied idempotently after the claim,
// so a crash between claim and move heals on retry.
//
// Deal statuses reuse the Stage A set (UI unchanged):
//   payment_held   funded, 24h seller-invite window running
//   buyer_review   invite sent, 7-day inspection running
//   completed      fee taken, price in seller pending-payout
//   cancelled      refunded to buyer balance pre-completion
// Dispute is a freeze flag (dispute_status) over any status.
import type { SupabaseClient } from "@supabase/supabase-js";
import { calculateFee, siteConfig } from "../config";
import type { DealRow, LedgerAccount, LedgerEntryType } from "../db/rows";
import { sendTemplateEmail, type EmailContext, type EmailTemplateName } from "./email";

export class EscrowError extends Error {
  constructor(public code: string, public status: number, message?: string) {
    super(message || code);
    this.name = "EscrowError";
  }
}

export interface DealRecord extends DealRow {
  invite_deadline_at: string | null;
  seller_accepted_at: string | null;
  invite_sent_at: string | null;
  inspection_ends_at: string | null;
  dispute_status: "none" | "open" | "resolved";
  dispute_reason: string;
  disputed_by: string | null;
  disputed_at: string | null;
  dispute_resolved_at: string | null;
  payout_released_at: string | null;
  refunded_at: string | null;
  cancelled_at: string | null;
}

const HOUR = 3600_000;
const DAY = 24 * HOUR;
export const INVITE_WINDOW_MS = 24 * HOUR;
export const INSPECTION_MS = siteConfig.transferWaitDays * DAY;
export const PAYOUT_DELAY_MS = siteConfig.payoutDelayDays * DAY;
export const CRYPTO_WITHDRAWAL_FEE = 1;
/** USDT withdrawal commission by network (matches reference). */
export const WITHDRAWAL_NETWORK_FEES: Record<string, number> = {
  usdttrc20: 1.6, usdtmatic: 1.0, usdterc20: 1.0, usdtbsc: 1.0,
  usdtarb: 1.0, usdtop: 1.0, usdtsol: 1.0, usdtavaxc: 1.0,
};
export const CARD_KYC_TOPUP_THRESHOLD = 500;

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
const num = (v: number | string) => Number(v);

// ------------------------------------------------------------
// Ledger primitives
// ------------------------------------------------------------
interface Leg {
  user_id: string | null;
  deal_id: string | null;
  account: LedgerAccount;
  entry_type: LedgerEntryType;
  direction: "debit" | "credit";
  amount: number;
  reference_type: string | null;
  reference_id: string | null;
  idempotency_key: string;
  metadata?: Record<string, unknown>;
  lifetime_topups_delta?: number;
  lifetime_withdrawals_delta?: number;
}

async function ledgerMove(db: SupabaseClient, legs: Leg[]): Promise<{ applied: boolean; duplicate: boolean }> {
  const { data, error } = await db.rpc("ledger_move", { p_legs: legs });
  if (error) {
    if (/insufficient_funds/i.test(error.message)) {
      throw new EscrowError("insufficient_balance", 402, "Insufficient balance for this operation.");
    }
    throw new EscrowError("ledger_failed", 500, error.message);
  }
  return data as { applied: boolean; duplicate: boolean };
}

async function hasLedgerKey(db: SupabaseClient, key: string): Promise<boolean> {
  const { data } = await db.from("ledger_entries").select("id").eq("idempotency_key", key).maybeSingle();
  return Boolean(data);
}

// ------------------------------------------------------------
// Deal rows, history, notifications
// ------------------------------------------------------------
export async function getDealRow(db: SupabaseClient, dealId: string): Promise<DealRecord> {
  const { data, error } = await db.from("deals").select("*").eq("id", dealId).maybeSingle();
  if (error) throw new EscrowError("deal_lookup_failed", 500, error.message);
  if (!data) throw new EscrowError("deal_not_found", 404);
  return data as DealRecord;
}

/** Status-guarded transition + history append. Returns null if the guard missed (already moved). */
async function transition(
  db: SupabaseClient,
  deal: DealRecord,
  patch: Record<string, unknown>,
  event: string,
  by: string,
  guard?: (q: any) => any
): Promise<DealRecord | null> {
  const status = (patch.status as string) || deal.status;
  let q = db
    .from("deals")
    .update({
      ...patch,
      history: [...(deal.history || []), { status, at: new Date().toISOString(), by, event }],
    })
    .eq("id", deal.id);
  if (guard) q = guard(q);
  const { data, error } = await q.select("*").maybeSingle();
  if (error) throw new EscrowError("deal_update_failed", 500, error.message);
  return (data as DealRecord) || null;
}

async function notify(
  db: SupabaseClient,
  userId: string,
  eventKey: string,
  title: string,
  body: string,
  dealId?: string
): Promise<boolean> {
  // Dedupe on metadata.event_key so retries don't re-notify.
  const { data: existing } = await db
    .from("notifications")
    .select("id")
    .eq("user_id", userId)
    .eq("metadata->>event_key", eventKey)
    .maybeSingle();
  if (existing) return false;
  await db.from("notifications").insert({
    user_id: userId,
    title,
    body,
    link: dealId ? `/deals/${dealId}` : "/profile/balance",
    type: "deal",
    metadata: { event_key: eventKey, deal_id: dealId ?? null },
  });
  return true;
}

async function notifyParties(
  db: SupabaseClient,
  deal: DealRecord,
  event: string,
  buyerMsg: [string, string],
  sellerMsg: [string, string]
): Promise<{ buyer: boolean; seller: boolean }> {
  const buyer = await notify(db, deal.buyer_id, `deal:${deal.id}:${event}:buyer`, buyerMsg[0], buyerMsg[1], deal.id);
  const seller = await notify(db, deal.seller_id, `deal:${deal.id}:${event}:seller`, sellerMsg[0], sellerMsg[1], deal.id);
  return { buyer, seller };
}

// ------------------------------------------------------------
// Email (Stage C) — fire-and-forget, never blocks/breaks a
// money move. Callers gate on notify() returning true so
// retries don't re-email. Log mode when Resend is unset.
// ------------------------------------------------------------
function emailUser(
  db: SupabaseClient,
  userId: string,
  template: EmailTemplateName,
  ctx: EmailContext = {}
): void {
  void (async () => {
    try {
      const { data: profile } = await db
        .from("profiles").select("email, name").eq("id", userId).maybeSingle();
      if (profile?.email) {
        await sendTemplateEmail(profile.email, template, { name: profile.name, ...ctx });
      }
    } catch (e) {
      console.error("[email] hook failed:", template, e instanceof Error ? e.message : e);
    }
  })();
}
const usd = (n: number) => `$${n.toFixed(2)}`;

export function publicDeal(d: DealRecord) {
  return {
    id: d.id,
    listingId: d.listing_id,
    serviceId: d.service_id,
    buyerId: d.buyer_id,
    sellerId: d.seller_id,
    price: num(d.price),
    fee: num(d.fee),
    feeRate: num(d.fee_rate),
    buyerTotal: round2(num(d.price) + num(d.fee)),
    dealType: d.deal_type,
    status: d.status,
    disputeStatus: d.dispute_status,
    disputeReason: d.dispute_reason || undefined,
    inviteDeadlineAt: d.invite_deadline_at,
    sellerAcceptedAt: d.seller_accepted_at,
    inviteSentAt: d.invite_sent_at,
    inspectionEndsAt: d.inspection_ends_at,
    completedAt: d.completed_at,
    payoutAt: d.payout_at,
    payoutReleasedAt: d.payout_released_at,
    refundedAt: d.refunded_at,
    cancelledAt: d.cancelled_at,
    deliveredAt: d.delivered_at,
    autoCompleteAt: d.auto_complete_at,
    history: d.history,
    createdAt: d.created_at,
  };
}

function assertParty(deal: DealRecord, userId: string): "buyer" | "seller" {
  if (deal.buyer_id === userId) return "buyer";
  if (deal.seller_id === userId) return "seller";
  throw new EscrowError("forbidden", 403, "You are not a party to this deal.");
}

// ------------------------------------------------------------
// Money legs per operation (deterministic idempotency keys)
// ------------------------------------------------------------
const total = (d: DealRecord) => round2(num(d.price) + num(d.fee));
/** Amount actually held in escrow: fee-only deals escrow just the fee. */
const heldTotal = (d: DealRecord) => (d.deal_type === "fee_only" ? round2(num(d.fee)) : total(d));

async function holdLegs(db: SupabaseClient, deal: DealRecord) {
  return ledgerMove(db, [
    { user_id: deal.buyer_id, deal_id: deal.id, account: "user_available", entry_type: "escrow_hold",
      direction: "debit", amount: heldTotal(deal), reference_type: "deal", reference_id: deal.id,
      idempotency_key: `deal:${deal.id}:hold:buyer-available` },
    { user_id: deal.buyer_id, deal_id: deal.id, account: "user_held", entry_type: "escrow_hold",
      direction: "credit", amount: heldTotal(deal), reference_type: "deal", reference_id: deal.id,
      idempotency_key: `deal:${deal.id}:hold:buyer-held` },
  ]);
}

async function refundLegs(db: SupabaseClient, deal: DealRecord) {
  if (!(await hasLedgerKey(db, `deal:${deal.id}:hold:buyer-held`))) return { applied: false, duplicate: true };
  return ledgerMove(db, [
    { user_id: deal.buyer_id, deal_id: deal.id, account: "user_held", entry_type: "refund",
      direction: "debit", amount: heldTotal(deal), reference_type: "deal", reference_id: deal.id,
      idempotency_key: `deal:${deal.id}:refund:buyer-held` },
    { user_id: deal.buyer_id, deal_id: deal.id, account: "user_available", entry_type: "refund",
      direction: "credit", amount: heldTotal(deal), reference_type: "deal", reference_id: deal.id,
      idempotency_key: `deal:${deal.id}:refund:buyer-available` },
  ]);
}

async function completionLegs(db: SupabaseClient, deal: DealRecord, sellerAmount: number, keyPrefix: string) {
  const price = num(deal.price), fee = num(deal.fee);
  if (deal.deal_type === "fee_only") sellerAmount = 0; // price moves outside escrow
  const platformFee = deal.deal_type === "fee_only" ? fee : round2(fee * (sellerAmount / price));
  const buyerBack = round2(heldTotal(deal) - sellerAmount - platformFee);
  const legs: Leg[] = [
    { user_id: deal.buyer_id, deal_id: deal.id, account: "user_held", entry_type: "escrow_release",
      direction: "debit", amount: heldTotal(deal), reference_type: "deal", reference_id: deal.id,
      idempotency_key: `deal:${deal.id}:${keyPrefix}:buyer-held` },
  ];
  if (sellerAmount > 0) legs.push(
    { user_id: deal.seller_id, deal_id: deal.id, account: "user_pending_payout", entry_type: "payout_hold",
      direction: "credit", amount: sellerAmount, reference_type: "deal", reference_id: deal.id,
      idempotency_key: `deal:${deal.id}:${keyPrefix}:seller-pending` });
  if (platformFee > 0) legs.push(
    { user_id: null, deal_id: deal.id, account: "platform_fees", entry_type: "fee",
      direction: "credit", amount: platformFee, reference_type: "deal", reference_id: deal.id,
      idempotency_key: `deal:${deal.id}:${keyPrefix}:platform-fee` });
  if (buyerBack > 0) legs.push(
    { user_id: deal.buyer_id, deal_id: deal.id, account: "user_available", entry_type: "refund",
      direction: "credit", amount: buyerBack, reference_type: "deal", reference_id: deal.id,
      idempotency_key: `deal:${deal.id}:${keyPrefix}:buyer-refund` });
  return ledgerMove(db, legs);
}

// ------------------------------------------------------------
// Deal lifecycle
// ------------------------------------------------------------
export interface CreateDealArgs {
  buyerId: string;
  listingId?: string;
  serviceId?: string;
  dealType?: "standard" | "instant" | "fee_only" | "service";
}

/**
 * Buy: snapshot price/seller from the DB (never the client),
 * claim the listing, debit price+fee into the hold and start
 * the 24h seller-invite window. Insufficient balance rolls
 * everything back and returns 402 with the required total.
 */
export async function createDealWithHold(db: SupabaseClient, args: CreateDealArgs): Promise<DealRecord> {
  if (Boolean(args.listingId) === Boolean(args.serviceId)) {
    throw new EscrowError("invalid_subject", 400, "Provide exactly one of listingId or serviceId.");
  }
  const isService = Boolean(args.serviceId);
  const table = isService ? "services" : "listings";
  const subjectId = (args.serviceId || args.listingId)!;
  const { data: subject, error } = await db.from(table).select("id, seller_id, price, status").eq("id", subjectId).maybeSingle();
  if (error) throw new EscrowError("subject_lookup_failed", 500, error.message);
  if (!subject) throw new EscrowError("subject_not_found", 404);
  if (subject.seller_id === args.buyerId) throw new EscrowError("own_listing", 400, "You cannot buy your own listing.");
  if (subject.status !== "live") throw new EscrowError("not_available", 409, "This listing is not available.");

  const price = round2(num(subject.price));
  const { data: settings } = await db.from("site_settings").select("fee_tiers, min_fee").eq("id", 1).maybeSingle();
  const fee = calculateFee(price, {
    tiers: Array.isArray(settings?.fee_tiers) ? settings.fee_tiers : undefined,
    minFee: settings?.min_fee != null ? num(settings.min_fee) : undefined,
  });

  // Claim the listing so two buyers can't fund the same channel.
  if (!isService) {
    const { data: claimed } = await db.from("listings").update({ status: "paused" })
      .eq("id", subjectId).eq("status", "live").select("id").maybeSingle();
    if (!claimed) throw new EscrowError("not_available", 409, "This listing was just taken.");
  }
  const restoreListing = async () => {
    if (!isService) await db.from("listings").update({ status: "live" }).eq("id", subjectId).eq("status", "paused");
  };

  const { data: inserted, error: insertError } = await db.from("deals").insert({
    buyer_id: args.buyerId,
    seller_id: subject.seller_id,
    listing_id: isService ? null : subjectId,
    service_id: isService ? subjectId : null,
    price,
    fee: fee.fee,
    fee_rate: fee.rate,
    fee_payer: "buyer",
    buyer_fee: fee.buyerFee,
    seller_fee: 0,
    deal_type: isService ? "service" : (args.dealType === "instant" || args.dealType === "fee_only" ? args.dealType : "standard"),
    status: "pending_seller",
    history: [{ status: "pending_seller", at: new Date().toISOString(), by: args.buyerId, event: "created" }],
  }).select("*").single();
  if (insertError || !inserted) {
    await restoreListing();
    throw new EscrowError("deal_create_failed", 500, insertError?.message);
  }
  const deal = inserted as DealRecord;

  try {
    await holdLegs(db, deal);
  } catch (e) {
    await db.from("deals").delete().eq("id", deal.id);
    await restoreListing();
    if (e instanceof EscrowError && e.code === "insufficient_balance") {
      throw new EscrowError("insufficient_balance", 402,
        `Balance too low: this deal needs $${(deal.deal_type === "fee_only" ? fee.fee : fee.buyerTotal).toFixed(2)} held in escrow (price $${price.toFixed(2)} + fee $${fee.fee.toFixed(2)}). Top up and retry.`);
    }
    throw e;
  }

  const funded = await transition(db, deal, {
    status: "payment_held",
    invite_deadline_at: isService ? null : new Date(Date.now() + INVITE_WINDOW_MS).toISOString(),
  }, "funded", args.buyerId);
  const result = funded || (await getDealRow(db, deal.id));

  // Deal chat + participants (best effort; unique deal_id dedupes).
  const { data: chat } = await db.from("chats").insert({ type: "deal", deal_id: deal.id }).select("id").maybeSingle();
  if (chat) {
    await db.from("chat_participants").insert([
      { chat_id: chat.id, user_id: deal.buyer_id, role: "buyer" },
      { chat_id: chat.id, user_id: deal.seller_id, role: "seller" },
    ]);
  }
  const fundedNotified = await notifyParties(db, result, "funded",
    ["Payment held in escrow", `Your $${total(result).toFixed(2)} is held safely. The seller has 24 hours to invite our agent.`],
    ["New funded deal", `A buyer funded $${total(result).toFixed(2)}. Invite our agent as Brand Account Owner within 24 hours.`]);
  if (fundedNotified.buyer) emailUser(db, result.buyer_id, "dealCreatedBuyer", { dealId: result.id, amount: usd(total(result)) });
  if (fundedNotified.seller) emailUser(db, result.seller_id, "dealCreatedSeller", { dealId: result.id, amount: usd(total(result)) });
  return result;
}

/** Seller accepts. Channel: acknowledges (invite still due in 24h). Service: work starts. */
export async function acceptDeal(db: SupabaseClient, dealId: string, userId: string): Promise<DealRecord> {
  const deal = await getDealRow(db, dealId);
  if (assertParty(deal, userId) !== "seller") throw new EscrowError("forbidden", 403, "Only the seller can accept.");
  if (deal.dispute_status === "open") throw new EscrowError("disputed", 409, "Deal is frozen by a dispute.");
  if (deal.status !== "payment_held") throw new EscrowError("invalid_state", 409, `Cannot accept from status ${deal.status}.`);
  const isService = deal.deal_type === "service";
  const updated = await transition(db, deal, {
    seller_accepted_at: deal.seller_accepted_at || new Date().toISOString(),
    ...(isService ? { status: "service_in_progress" } : {}),
  }, "seller_accepted", userId, (q) => q.eq("status", "payment_held"));
  if (!updated) throw new EscrowError("invalid_state", 409, "Deal state changed; refresh and retry.");
  if (await notify(db, deal.buyer_id, `deal:${deal.id}:accepted:buyer`, "Seller accepted your deal",
    isService ? "The seller started working on your order." : "The seller accepted and will invite our agent shortly.", deal.id)) {
    emailUser(db, deal.buyer_id, "dealAccepted", { dealId: deal.id });
  }
  return updated;
}

/** Seller invited the agent as Brand Account Owner → 7-day inspection starts. */
export async function inviteSent(db: SupabaseClient, dealId: string, userId: string): Promise<DealRecord> {
  const deal = await getDealRow(db, dealId);
  if (assertParty(deal, userId) !== "seller") throw new EscrowError("forbidden", 403, "Only the seller can send the invite.");
  if (deal.deal_type === "service") throw new EscrowError("invalid_state", 409, "Service deals have no channel invite.");
  if (deal.dispute_status === "open") throw new EscrowError("disputed", 409, "Deal is frozen by a dispute.");
  if (deal.status !== "payment_held") throw new EscrowError("invalid_state", 409, `Cannot send invite from status ${deal.status}.`);
  const now = new Date();
  const updated = await transition(db, deal, {
    status: "buyer_review",
    seller_accepted_at: deal.seller_accepted_at || now.toISOString(),
    invite_sent_at: now.toISOString(),
    inspection_ends_at: new Date(now.getTime() + INSPECTION_MS).toISOString(),
  }, "invite_sent", userId, (q) => q.eq("status", "payment_held"));
  if (!updated) throw new EscrowError("invalid_state", 409, "Deal state changed; refresh and retry.");
  if (await notify(db, deal.buyer_id, `deal:${deal.id}:invite:buyer`, "Seller invited our agent",
    "You will get manager access for the 7-day inspection. Do not change the channel during inspection unless you accept it.", deal.id)) {
    emailUser(db, deal.buyer_id, "inviteSent", { dealId: deal.id });
  }
  return updated;
}

const COMPLETABLE = ["buyer_review", "transfer_waiting", "buyer_confirmed", "service_delivered", "service_in_progress"];

/**
 * Completion: fee → platform, price → seller pending-payout,
 * payout_at = +7 days. Buyer confirms, cron auto-completes at
 * inspection end, or admin forces (force=true, any funded state).
 */
export async function completeDeal(
  db: SupabaseClient, dealId: string, actorId: string,
  opts: { force?: boolean; sellerAmount?: number } = {}
): Promise<DealRecord> {
  let deal = await getDealRow(db, dealId);
  const partial = opts.sellerAmount != null && round2(opts.sellerAmount) < num(deal.price);
  if (deal.status === "completed") {
    // Retry after a crash: re-apply the same money legs idempotently
    // (a partial release stays partial — read the held seller amount back).
    const { data: leg } = await db.from("ledger_entries").select("amount, idempotency_key")
      .eq("deal_id", deal.id).eq("account", "user_pending_payout").eq("direction", "credit")
      .order("created_at", { ascending: true }).limit(1).maybeSingle();
    if (leg && String(leg.idempotency_key).includes(":partial:")) {
      await completionLegs(db, deal, round2(num(leg.amount)), "partial");
    } else {
      await completionLegs(db, deal, num(deal.price), "complete");
    }
    return deal;
  }
  if (deal.dispute_status === "open" && !opts.force) throw new EscrowError("disputed", 409, "Deal is frozen by a dispute.");
  const allowed = opts.force
    ? ["payment_held", "transfer_invite", ...COMPLETABLE]
    : COMPLETABLE;
  if (!allowed.includes(deal.status)) {
    throw new EscrowError("invalid_state", 409, `Cannot complete from status ${deal.status}.`);
  }
  const now = new Date();
  const claimed = await transition(db, deal, {
    status: "completed",
    completed_at: now.toISOString(),
    payout_at: new Date(now.getTime() + PAYOUT_DELAY_MS).toISOString(),
    ...(deal.dispute_status === "open"
      ? { dispute_status: "resolved", dispute_resolved_at: now.toISOString() } : {}),
  }, partial ? "completed_partial" : "completed", actorId,
    (q) => q.in("status", allowed));
  if (!claimed) {
    deal = await getDealRow(db, dealId);
    if (deal.status === "completed") return completeDeal(db, dealId, actorId, opts);
    throw new EscrowError("invalid_state", 409, "Deal state changed; refresh and retry.");
  }
  deal = claimed;
  await completionLegs(db, deal, partial ? round2(opts.sellerAmount!) : num(deal.price),
    partial ? "partial" : "complete");
  if (deal.listing_id) await db.from("listings").update({ status: "sold" }).eq("id", deal.listing_id);
  const completedNotified = await notifyParties(db, deal, "completed",
    ["Deal completed", "Ownership transfer is complete. This sale is now final."],
    ["Deal completed", `Your $${num(deal.price).toFixed(2)} will be credited to your balance on ${deal.payout_at?.slice(0, 10)}.`]);
  if (completedNotified.buyer) emailUser(db, deal.buyer_id, "dealCompletedBuyer", { dealId: deal.id });
  if (completedNotified.seller) {
    emailUser(db, deal.seller_id, "dealCompletedSeller", {
      dealId: deal.id,
      amount: usd(partial ? round2(opts.sellerAmount!) : num(deal.price)),
    });
  }
  return deal;
}

/** Pre-completion cancel → full price+fee refund to buyer balance, listing relisted. */
export async function cancelDeal(
  db: SupabaseClient, dealId: string, actorId: string, opts: { force?: boolean; reason?: string } = {}
): Promise<DealRecord> {
  let deal = await getDealRow(db, dealId);
  if (deal.status === "cancelled" || deal.status === "refunded") {
    await refundLegs(db, deal); // heal a crash between claim and refund
    return deal;
  }
  if (deal.status === "completed") throw new EscrowError("final", 409, "Completed deals are final and cannot be cancelled.");
  if (deal.dispute_status === "open" && !opts.force) throw new EscrowError("disputed", 409, "Deal is frozen by a dispute; an admin must resolve it.");
  const now = new Date();
  const claimed = await transition(db, deal, {
    status: "cancelled",
    cancelled_at: now.toISOString(),
    refunded_at: now.toISOString(),
    ...(deal.dispute_status === "open"
      ? { dispute_status: "resolved", dispute_resolved_at: now.toISOString() } : {}),
  }, opts.reason ? `cancelled:${opts.reason}` : "cancelled", actorId,
    (q) => q.not("status", "in", "(completed,cancelled,refunded)"));
  if (!claimed) throw new EscrowError("invalid_state", 409, "Deal state changed; refresh and retry.");
  deal = claimed;
  await refundLegs(db, deal);
  if (deal.listing_id) {
    await db.from("listings").update({ status: "live" }).eq("id", deal.listing_id).eq("status", "paused");
  }
  await notifyParties(db, deal, "cancelled",
    ["Deal cancelled — refunded", `$${total(deal).toFixed(2)} was returned to your balance.`],
    ["Deal cancelled", "The deal was cancelled and the buyer was refunded to their balance."]);
  return deal;
}

/** Open a dispute: freezes timers/payout until an admin resolves. */
export async function openDispute(db: SupabaseClient, dealId: string, userId: string, reason: string): Promise<DealRecord> {
  const deal = await getDealRow(db, dealId);
  assertParty(deal, userId);
  if (deal.status === "cancelled" || deal.status === "refunded") throw new EscrowError("invalid_state", 409, "Deal is already closed.");
  if (deal.status === "completed" && deal.payout_released_at) throw new EscrowError("final", 409, "Payout already released; this sale is final.");
  if (deal.dispute_status === "open") return deal;
  const now = new Date();
  const updated = await transition(db, deal, {
    dispute_status: "open",
    dispute_reason: reason.slice(0, 2000),
    disputed_by: userId,
    disputed_at: now.toISOString(),
  }, "dispute_opened", userId, (q) => q.neq("dispute_status", "open"));
  if (!updated) return getDealRow(db, dealId);
  const other = userId === deal.buyer_id ? deal.seller_id : deal.buyer_id;
  if (await notify(db, other, `deal:${deal.id}:dispute:${now.getTime()}`,
    "A dispute was opened", "This deal is frozen while our team reviews it. Keep all communication in the deal chat.", deal.id)) {
    emailUser(db, other, "disputeOpened", { dealId: deal.id });
  }
  return updated;
}

/** Admin dispute/override actions. Every action is audit-logged by the route. */
export async function adminDealAction(
  db: SupabaseClient, dealId: string, adminId: string,
  action: string, sellerAmount?: number
): Promise<DealRecord> {
  const deal = await getDealRow(db, dealId);
  switch (action) {
    case "resume": { // unfreeze, timers continue
      if (deal.dispute_status !== "open") throw new EscrowError("invalid_state", 409, "No open dispute on this deal.");
      const updated = await transition(db, deal, {
        dispute_status: "resolved", dispute_resolved_at: new Date().toISOString(),
      }, "dispute_resumed", adminId, (q) => q.eq("dispute_status", "open"));
      if (!updated) throw new EscrowError("invalid_state", 409, "Deal state changed; refresh and retry.");
      await notifyParties(db, updated, `resumed:${Date.now()}`,
        ["Dispute resolved", "Your deal is unfrozen and continues as normal."],
        ["Dispute resolved", "Your deal is unfrozen and continues as normal."]);
      return updated;
    }
    case "refund_buyer":
    case "force_cancel":
      return cancelDeal(db, dealId, adminId, { force: true, reason: "admin" });
    case "force_complete":
      return completeDeal(db, dealId, adminId, { force: true });
    case "partial_release": {
      if (sellerAmount == null || !(sellerAmount >= 0) || sellerAmount > num(deal.price)) {
        throw new EscrowError("invalid_amount", 400, "sellerAmount must be between 0 and the deal price.");
      }
      if (round2(sellerAmount) === num(deal.price)) return completeDeal(db, dealId, adminId, { force: true });
      return completeDeal(db, dealId, adminId, { force: true, sellerAmount });
    }
    case "mark_delivered": { // service deals: starts the 3-day auto-complete clock
      if (deal.deal_type !== "service") throw new EscrowError("invalid_state", 409, "Only service deals can be marked delivered.");
      if (!["payment_held", "service_in_progress"].includes(deal.status)) {
        throw new EscrowError("invalid_state", 409, `Cannot mark delivered from status ${deal.status}.`);
      }
      const now = new Date();
      const updated = await transition(db, deal, {
        status: "service_delivered",
        delivered_at: now.toISOString(),
        auto_complete_at: new Date(now.getTime() + siteConfig.serviceAutoCompleteDays * DAY).toISOString(),
      }, "service_delivered", adminId, (q) => q.in("status", ["payment_held", "service_in_progress"]));
      if (!updated) throw new EscrowError("invalid_state", 409, "Deal state changed; refresh and retry.");
      await notify(db, deal.buyer_id, `deal:${deal.id}:delivered:buyer`, "Service delivered",
        `Please confirm within ${siteConfig.serviceAutoCompleteDays} days or the deal completes automatically.`, deal.id);
      return updated;
    }
    default:
      throw new EscrowError("invalid_action", 400,
        "action must be resume | refund_buyer | force_cancel | force_complete | partial_release | mark_delivered.");
  }
}

/** Seller pending-payout → available (cron, 7 days after completion). */
export async function releasePayout(db: SupabaseClient, dealId: string): Promise<DealRecord> {
  const deal = await getDealRow(db, dealId);
  if (deal.status !== "completed") throw new EscrowError("invalid_state", 409, "Deal is not completed.");
  if (deal.dispute_status === "open") throw new EscrowError("disputed", 409, "Payout frozen by a dispute.");
  if (!deal.payout_released_at) {
    const claimed = await transition(db, deal, { payout_released_at: new Date().toISOString() },
      "payout_released", "system", (q) => q.is("payout_released_at", null));
    if (!claimed) return getDealRow(db, dealId);
  }
  // Price actually held for the seller (partial releases hold less):
  // read it back from the completion ledger leg.
  const { data: leg } = await db.from("ledger_entries").select("amount")
    .eq("deal_id", deal.id).eq("account", "user_pending_payout").eq("direction", "credit")
    .order("created_at", { ascending: true }).limit(1).maybeSingle();
  const amount = leg ? round2(num(leg.amount)) : num(deal.price);
  if (amount > 0) {
    await ledgerMove(db, [
      { user_id: deal.seller_id, deal_id: deal.id, account: "user_pending_payout", entry_type: "payout_release",
        direction: "debit", amount, reference_type: "deal", reference_id: deal.id,
        idempotency_key: `deal:${deal.id}:payout:seller-pending` },
      { user_id: deal.seller_id, deal_id: deal.id, account: "user_available", entry_type: "payout_release",
        direction: "credit", amount, reference_type: "deal", reference_id: deal.id,
        idempotency_key: `deal:${deal.id}:payout:seller-available` },
    ]);
  }
  if (await notify(db, deal.seller_id, `deal:${deal.id}:payout:seller`, "Payout credited",
    `$${amount.toFixed(2)} was credited to your balance and can be withdrawn after KYC.`, deal.id)) {
    emailUser(db, deal.seller_id, "payoutReleased", { dealId: deal.id, amount: usd(amount) });
  }
  return getDealRow(db, dealId);
}

// ------------------------------------------------------------
// Top-ups (webhook credit) and withdrawals
// ------------------------------------------------------------
/** Credit a paid top-up to the wallet. Idempotent per topup row. */
export async function creditTopup(
  db: SupabaseClient, topupId: string, creditAmount: number,
  extra: { cryptoAmount?: number; cryptoCurrency?: string } = {}
): Promise<{ credited: boolean; duplicate: boolean }> {
  const { data: topup, error } = await db.from("topups").select("*").eq("id", topupId).maybeSingle();
  if (error) throw new EscrowError("topup_lookup_failed", 500, error.message);
  if (!topup) throw new EscrowError("topup_not_found", 404);
  const amount = round2(Number(topup.amount) || creditAmount); // fee charged on top is not credited
  if (!(amount > 0)) throw new EscrowError("invalid_amount", 400, "Credit amount must be positive.");

  await db.from("topups").update({
    status: "completed",
    amount,
    completed_at: new Date().toISOString(),
    ...(extra.cryptoAmount != null ? { crypto_amount: extra.cryptoAmount } : {}),
    ...(extra.cryptoCurrency ? { crypto_currency: extra.cryptoCurrency } : {}),
  }).eq("id", topupId).in("status", ["pending", "processing"]);

  const result = await ledgerMove(db, [
    { user_id: null, deal_id: null, account: "external", entry_type: "topup", direction: "debit",
      amount, reference_type: "topup", reference_id: topupId,
      idempotency_key: `topup:${topupId}:credit:external`,
      metadata: { provider: topup.provider, provider_ref: topup.provider_ref } },
    { user_id: topup.user_id, deal_id: null, account: "user_available", entry_type: "topup", direction: "credit",
      amount, reference_type: "topup", reference_id: topupId,
      idempotency_key: `topup:${topupId}:credit:user`,
      lifetime_topups_delta: amount,
      metadata: { provider: topup.provider, provider_ref: topup.provider_ref } },
  ]);
  if (result.applied) {
    await notify(db, topup.user_id, `topup:${topupId}:credited`, "Balance topped up",
      `$${amount.toFixed(2)} was added to your balance.`);
  }
  return { credited: result.applied, duplicate: result.duplicate };
}

export interface WithdrawalArgs {
  userId: string;
  kycStatus: string;
  method: "card" | "crypto" | "bank" | "payoneer" | "manual";
  amount: number;
  destination?: string;
  cryptoCurrency?: string;
}

/**
 * Withdrawal request: KYC gate, funds debited immediately
 * (available → external) so they can't be double-spent while
 * pending; rejection refunds them. Crypto fee is a flat $1.
 * Card withdrawals go back to the original top-up card only.
 */
export async function requestWithdrawal(db: SupabaseClient, args: WithdrawalArgs) {
  if (args.kycStatus !== "approved") {
    throw new EscrowError("kyc_required", 403, "Withdrawals require approved KYC verification.");
  }
  const amount = round2(args.amount);
  const fee = args.method === "crypto" ? (WITHDRAWAL_NETWORK_FEES[(args.cryptoCurrency || "").toLowerCase()] ?? CRYPTO_WITHDRAWAL_FEE) : 0;
  if (!(amount > fee)) throw new EscrowError("invalid_amount", 400, `Amount must be more than the $${fee} fee.`);
  const destination = args.method === "card"
    ? (args.destination?.trim() || "Original top-up card (refund to source)")
    : args.destination?.trim();
  if (!destination) throw new EscrowError("destination_required", 400, "A payout destination is required.");
  if (args.method === "crypto" && !args.cryptoCurrency?.trim()) {
    throw new EscrowError("destination_required", 400, "cryptoCurrency is required for crypto withdrawals.");
  }

  const { data: row, error } = await db.from("withdrawals").insert({
    user_id: args.userId,
    method: args.method,
    amount,
    fee,
    destination,
    crypto_currency: args.cryptoCurrency?.trim() || null,
    status: "requested",
    note: args.method === "card" ? "Refund to original top-up card only." : "",
  }).select("*").single();
  if (error || !row) throw new EscrowError("withdrawal_create_failed", 500, error?.message);

  try {
    await ledgerMove(db, [
      { user_id: args.userId, deal_id: null, account: "user_available", entry_type: "withdrawal",
        direction: "debit", amount, reference_type: "withdrawal", reference_id: row.id,
        idempotency_key: `withdrawal:${row.id}:debit:user`, lifetime_withdrawals_delta: amount },
      { user_id: null, deal_id: null, account: "external", entry_type: "withdrawal",
        direction: "credit", amount, reference_type: "withdrawal", reference_id: row.id,
        idempotency_key: `withdrawal:${row.id}:debit:external` },
    ]);
  } catch (e) {
    await db.from("withdrawals").delete().eq("id", row.id);
    throw e;
  }
  emailUser(db, args.userId, "withdrawalRequested", { amount: usd(amount) });
  return publicWithdrawal(row);
}

export function publicWithdrawal(w: any) {
  return {
    id: w.id,
    userId: w.user_id,
    method: w.method,
    amount: num(w.amount),
    fee: num(w.fee),
    netAmount: round2(num(w.amount) - num(w.fee)),
    destination: w.destination,
    cryptoCurrency: w.crypto_currency,
    // DB 'requested' = pending review, 'completed' = paid out.
    status: w.status,
    statusLabel: w.status === "requested" ? "pending" : w.status === "completed" ? "paid" : w.status,
    providerRef: w.provider_ref,
    note: w.note,
    processedAt: w.processed_at,
    createdAt: w.created_at,
  };
}

/** Admin queue actions: approve (no money move), paid, reject (refund). */
export async function reviewWithdrawal(
  db: SupabaseClient, withdrawalId: string, adminId: string,
  action: "approve" | "reject" | "paid", opts: { providerRef?: string; note?: string } = {}
) {
  const { data: w, error } = await db.from("withdrawals").select("*").eq("id", withdrawalId).maybeSingle();
  if (error) throw new EscrowError("withdrawal_lookup_failed", 500, error.message);
  if (!w) throw new EscrowError("withdrawal_not_found", 404);
  const amount = round2(num(w.amount));

  const refund = () => ledgerMove(db, [
    { user_id: null, deal_id: null, account: "external", entry_type: "withdrawal", direction: "debit",
      amount, reference_type: "withdrawal", reference_id: w.id,
      idempotency_key: `withdrawal:${w.id}:reject:external` },
    { user_id: w.user_id, deal_id: null, account: "user_available", entry_type: "withdrawal", direction: "credit",
      amount, reference_type: "withdrawal", reference_id: w.id,
      idempotency_key: `withdrawal:${w.id}:reject:user`, lifetime_withdrawals_delta: -amount },
  ]);

  if (action === "reject") {
    if (w.status === "rejected") { await refund(); return publicWithdrawal(w); }
    if (!["requested", "approved", "processing"].includes(w.status)) {
      throw new EscrowError("invalid_state", 409, `Cannot reject a ${w.status} withdrawal.`);
    }
    const { data: updated } = await db.from("withdrawals").update({
      status: "rejected", reviewed_by: adminId, processed_at: new Date().toISOString(),
      note: opts.note ?? w.note,
    }).eq("id", w.id).in("status", ["requested", "approved", "processing"]).select("*").maybeSingle();
    if (!updated) throw new EscrowError("invalid_state", 409, "Withdrawal state changed; refresh and retry.");
    await refund();
    if (await notify(db, w.user_id, `withdrawal:${w.id}:rejected`, "Withdrawal rejected",
      `$${amount.toFixed(2)} was returned to your balance.`)) {
      emailUser(db, w.user_id, "withdrawalRejected", { amount: usd(amount) });
    }
    return publicWithdrawal(updated);
  }

  const from = action === "approve" ? ["requested"] : ["approved", "processing"];
  const to = action === "approve" ? "approved" : "completed"; // completed = paid
  if (w.status === to) return publicWithdrawal(w);
  if (!from.includes(w.status)) {
    throw new EscrowError("invalid_state", 409, `Cannot ${action} a ${w.status} withdrawal.`);
  }
  const { data: updated, error: updateError } = await db.from("withdrawals").update({
    status: to,
    reviewed_by: adminId,
    ...(action === "paid"
      ? { processed_at: new Date().toISOString(), provider_ref: opts.providerRef ?? w.provider_ref }
      : {}),
    ...(opts.note != null ? { note: opts.note } : {}),
  }).eq("id", w.id).in("status", from).select("*").maybeSingle();
  if (updateError) throw new EscrowError("withdrawal_update_failed", 500, updateError.message);
  if (!updated) throw new EscrowError("invalid_state", 409, "Withdrawal state changed; refresh and retry.");
  if (await notify(db, w.user_id, `withdrawal:${w.id}:${action}`,
    action === "paid" ? "Withdrawal paid" : "Withdrawal approved",
    action === "paid"
      ? `$${round2(amount - num(w.fee)).toFixed(2)} was sent to your ${w.method} destination.`
      : "Your withdrawal was approved and will be processed within 48 hours.")) {
    emailUser(db, w.user_id, action === "paid" ? "withdrawalPaid" : "withdrawalApproved", {
      amount: usd(action === "paid" ? round2(amount - num(w.fee)) : amount),
    });
  }
  return publicWithdrawal(updated);
}

// ------------------------------------------------------------
// Cron timers
// ------------------------------------------------------------
export async function processDealTimers(db: SupabaseClient, limit = 50) {
  const nowIso = new Date().toISOString();
  const summary = {
    inviteExpired: [] as string[],
    inspectionCompleted: [] as string[],
    serviceAutoCompleted: [] as string[],
    payoutsReleased: [] as string[],
    inspectionReminders: [] as string[],
    errors: [] as { dealId: string; error: string }[],
  };
  const run = async (ids: string[], fn: (id: string) => Promise<unknown>, bucket: string[]) => {
    for (const id of ids) {
      try { await fn(id); bucket.push(id); }
      catch (e) { summary.errors.push({ dealId: id, error: e instanceof Error ? e.message : String(e) }); }
    }
  };
  const ids = async (build: (q: any) => any) => {
    const { data } = await build(db.from("deals").select("id").neq("dispute_status", "open").limit(limit));
    return (data || []).map((r: any) => r.id as string);
  };

  // 24h invite window missed → cancel + full refund to buyer.
  await run(
    await ids((q) => q.eq("status", "payment_held").not("invite_deadline_at", "is", null).lt("invite_deadline_at", nowIso)),
    (id) => cancelDeal(db, id, "system", { reason: "invite_expired" }),
    summary.inviteExpired
  );
  // Inspection ends within 24h → remind the buyer once
  // (notify dedupe key makes hourly cron runs send it once).
  {
    const soonIso = new Date(Date.now() + DAY).toISOString();
    const { data: ending } = await db.from("deals").select("id, buyer_id")
      .in("status", ["buyer_review", "transfer_waiting"])
      .neq("dispute_status", "open")
      .not("inspection_ends_at", "is", null)
      .gt("inspection_ends_at", nowIso).lt("inspection_ends_at", soonIso)
      .limit(limit);
    for (const d of ending || []) {
      try {
        if (await notify(db, d.buyer_id, `deal:${d.id}:inspection-ending:buyer`,
          "Inspection ending soon",
          "Your 7-day inspection ends within about 24 hours. Confirm the deal or open a dispute before it ends, or it completes automatically.",
          d.id)) {
          emailUser(db, d.buyer_id, "inspectionEnding", { dealId: d.id });
          summary.inspectionReminders.push(d.id);
        }
      } catch (e) {
        summary.errors.push({ dealId: d.id, error: e instanceof Error ? e.message : String(e) });
      }
    }
  }
  // 7-day inspection over → auto-complete.
  await run(
    await ids((q) => q.in("status", ["buyer_review", "transfer_waiting"]).not("inspection_ends_at", "is", null).lt("inspection_ends_at", nowIso)),
    (id) => completeDeal(db, id, "system"),
    summary.inspectionCompleted
  );
  // Service delivered + 3 days → auto-complete.
  await run(
    await ids((q) => q.eq("status", "service_delivered").not("auto_complete_at", "is", null).lt("auto_complete_at", nowIso)),
    (id) => completeDeal(db, id, "system"),
    summary.serviceAutoCompleted
  );
  // Completion + 7 days → seller pending-payout → available.
  await run(
    await ids((q) => q.eq("status", "completed").is("payout_released_at", null).not("payout_at", "is", null).lt("payout_at", nowIso)),
    (id) => releasePayout(db, id),
    summary.payoutsReleased
  );
  return summary;
}
