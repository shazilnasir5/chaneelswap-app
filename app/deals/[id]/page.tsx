"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { REVIEW_TAGS, formatUsd, siteConfig } from "@/lib/config";
import {
  dealEscrowAmount,
  dealSellerReceives,
  dealStatusLabels,
  dealStepsFor,
  dealSubjectName,
  dealTypeLabels,
  useStore,
} from "@/lib/store";
import type { DealStatus } from "@/lib/types";
import { markChatThreadRead } from "@/lib/chatRead";

function statusBadge(status: DealStatus) {
  switch (status) {
    case "completed":
      return <span className="badge bg-emerald-100 text-emerald-800">{dealStatusLabels[status]}</span>;
    case "cancelled":
      return <span className="badge bg-slate-200 text-slate-700">{dealStatusLabels[status]}</span>;
    case "refunded":
      return <span className="badge bg-red-100 text-red-800">{dealStatusLabels[status]}</span>;
    case "buyer_confirmed":
    case "service_delivered":
      return <span className="badge bg-teal-100 text-teal-800">{dealStatusLabels[status]}</span>;
    default:
      return <span className="badge bg-blue-100 text-blue-800">{dealStatusLabels[status]}</span>;
  }
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function DealRoomPage({ params }: { params: { id: string } }) {
  const {
    user,
    ready,
    db,
    advanceDeal,
    deliverService,
    confirmService,
    sendMessage,
    addReview,
    userById,
    listingById,
    serviceById,
  } = useStore();
  const [message, setMessage] = useState("");
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState("");
  const [reviewText, setReviewText] = useState("");
  const [reviewSent, setReviewSent] = useState(false);
  const [reviewTags, setReviewTags] = useState<string[]>([]);

  // The deal room shows the chat, so opening it reads the thread.
  const dealMessageCount = db.messages.filter((m) => m.dealId === params.id).length;
  useEffect(() => {
    if (user) markChatThreadRead(user.id, params.id);
  }, [user, params.id, dealMessageCount]);

  if (!ready) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16 text-center text-sm text-slate-500">Loading…</div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 sm:px-6">
        <div className="card p-8 text-center">
          <h1 className="text-2xl font-extrabold text-slate-900">Please sign in</h1>
          <p className="mt-2 text-sm text-slate-500">
            Sign in to open this deal room on {siteConfig.name}.
          </p>
          <Link href="/login" className="btn-primary mt-6">
            Sign in
          </Link>
        </div>
      </div>
    );
  }

  const deal = db.deals.find((d) => d.id === params.id);
  const hasAccess =
    deal !== undefined &&
    (user.role === "admin" || deal.buyerId === user.id || deal.sellerId === user.id);

  if (!deal || !hasAccess) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 sm:px-6">
        <div className="card p-8 text-center">
          <h1 className="text-2xl font-extrabold text-slate-900">Deal not found</h1>
          <p className="mt-2 text-sm text-slate-500">
            This deal does not exist, or your account does not have access to it. Only the buyer,
            the seller and the {siteConfig.name} team can open a deal room.
          </p>
          <Link href="/deals" className="btn-primary mt-6">
            Back to my deals
          </Link>
        </div>
      </div>
    );
  }

  const listing = deal.listingId ? listingById(deal.listingId) : undefined;
  const service = deal.serviceId ? serviceById(deal.serviceId) : undefined;
  const subject = dealSubjectName(db, deal);
  const buyer = userById(deal.buyerId);
  const seller = userById(deal.sellerId);
  const isBuyer = deal.buyerId === user.id;
  const isSeller = deal.sellerId === user.id;
  const isAdmin = user.role === "admin";
  const isService = deal.type === "service";
  const isInstant = deal.type === "instant";
  const isFeeOnly = deal.type === "fee_only";

  const isTerminal = deal.status === "completed" || deal.status === "cancelled" || deal.status === "refunded";
  const refundable: DealStatus[] = [
    "payment_held",
    "transfer_invite",
    "buyer_review",
    "transfer_waiting",
    "buyer_confirmed",
    "service_in_progress",
    "service_delivered",
  ];

  const steps = dealStepsFor(deal);
  const reachedAt = new Map<DealStatus, string>();
  deal.history.forEach((h) => reachedAt.set(h.status, h.at));
  const currentStepIndex = steps.indexOf(deal.status);

  const messages = db.messages
    .filter((m) => m.dealId === deal.id)
    .slice()
    .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());

  const myReview = db.reviews.find((r) => r.dealId === deal.id && r.authorId === user.id);

  function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!message.trim() || !deal) return;
    sendMessage(deal.id, message);
    setMessage("");
  }

  function handleReview(e: React.FormEvent) {
    e.preventDefault();
    if (!deal || !reviewTitle.trim() || !reviewText.trim()) return;
    addReview({
      targetType: isService ? "service" : "seller",
      targetId: isService && deal.serviceId ? deal.serviceId : deal.sellerId,
      rating: reviewRating,
      title: reviewTitle,
      text: reviewText,
      tags: reviewTags,
      dealId: deal.id,
    });
    setReviewSent(true);
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            {dealTypeLabels[deal.type]} · Deal room
          </p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900">
            {listing ? (
              <Link href={`/channel/${listing.id}`} className="hover:text-brand-blue">
                {listing.channelName}
              </Link>
            ) : service ? (
              <Link href={`/services/${service.slug}`} className="hover:text-brand-blue">
                {service.title}
              </Link>
            ) : (
              subject
            )}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Deal {deal.id} · Started {formatDate(deal.createdAt)} · Buyer: {buyer?.name ?? "—"} ·
            Seller: {seller?.name ?? "—"}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {statusBadge(deal.status)}
            <span className="badge bg-slate-100 text-slate-700">
              {deal.feeRate}% fee tier
            </span>
            {isInstant && <span className="badge bg-blue-100 text-blue-800">⚡ Instant Buy</span>}
            {isFeeOnly && <span className="badge bg-violet-100 text-violet-800">Fee-only escrow</span>}
          </div>
        </div>
        <Link href="/deals" className="btn-secondary">
          ← All deals
        </Link>
      </div>

      {/* Price breakdown */}
      <div className="card mt-6 p-6">
        <h2 className="font-bold text-slate-900">Price breakdown</h2>
        <dl className="mt-4 space-y-2 text-sm">
          <div className="flex items-center justify-between">
            <dt className="text-slate-600">{isService ? "Service price" : isFeeOnly ? "Agreed channel price (paid directly)" : "Channel price"}</dt>
            <dd className="font-semibold text-slate-900">{formatUsd(deal.price)}</dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-slate-600">
              Escrow fee ({deal.feeRate}%, paid by buyer)
            </dt>
            <dd className="font-semibold text-slate-900">{formatUsd(deal.fee)}</dd>
          </div>
          {deal.buyerFee > 0 && (
            <div className="flex items-center justify-between">
              <dt className="text-slate-600">Buyer&apos;s fee share</dt>
              <dd className="font-semibold text-slate-900">{formatUsd(deal.buyerFee)}</dd>
            </div>
          )}
          {deal.sellerFee > 0 && (
            <div className="flex items-center justify-between">
              <dt className="text-slate-600">Seller&apos;s fee share (from proceeds)</dt>
              <dd className="font-semibold text-slate-900">{formatUsd(deal.sellerFee)}</dd>
            </div>
          )}
          <div className="flex items-center justify-between border-t border-slate-100 pt-2">
            <dt className="font-semibold text-slate-900">
              {isFeeOnly ? "Buyer pays into escrow (fee only)" : "Total the buyer pays into escrow"}
            </dt>
            <dd className="font-extrabold text-slate-900">{formatUsd(dealEscrowAmount(deal))}</dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-slate-600">Seller receives on completion</dt>
            <dd className="font-semibold text-emerald-700">{formatUsd(dealSellerReceives(deal))}</dd>
          </div>
        </dl>
        {isFeeOnly && (
          <p className="mt-3 text-xs leading-5 text-slate-500">
            In a fee-only deal the channel price is settled directly between buyer and seller;{" "}
            {siteConfig.name} holds only the escrow fee and supervises the transfer.
          </p>
        )}
        {deal.status === "completed" && deal.payoutAt && (
          <p className="mt-3 text-xs text-slate-500">
            Escrow released. Seller payout is scheduled within {siteConfig.payoutDelayDays} days
            of completion (completed {deal.completedAt ? formatDate(deal.completedAt) : ""}).
          </p>
        )}
      </div>

      {/* Terminal banner */}
      {deal.status === "cancelled" && (
        <div className="mt-6 rounded-2xl border border-slate-300 bg-slate-100 px-5 py-4 text-sm text-slate-800">
          <p className="font-semibold">This deal was cancelled.</p>
          <p className="mt-1">No payment was released.{!isService && " The channel listing returns to the marketplace."}</p>
        </div>
      )}
      {deal.status === "refunded" && (
        <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-900">
          <p className="font-semibold">This deal was refunded.</p>
          <p className="mt-1">
            The escrow payment is being returned to the buyer{!isService && ", and the channel stays with the seller"}.
          </p>
        </div>
      )}
      {deal.status === "completed" && (
        <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm text-emerald-900">
          <p className="font-semibold">Deal completed — escrow released.</p>
          <p className="mt-1">
            {isService
              ? "The service was delivered and confirmed, and the seller's payment has been released from escrow."
              : "The buyer is now the primary owner of the channel and the seller's payment has been released from escrow."}{" "}
            Thank you for using {siteConfig.name}.
          </p>
        </div>
      )}

      {/* Progress timeline */}
      <div className="card mt-6 p-6">
        <h2 className="font-bold text-slate-900">Deal progress</h2>
        <ol className="mt-5 space-y-0">
          {steps.map((step, i) => {
            const at = reachedAt.get(step);
            const isCurrent = deal.status === step;
            const isDone =
              at !== undefined && (!isCurrent || deal.status === "completed") && currentStepIndex >= i;
            const state = isDone ? "done" : isCurrent ? "current" : at !== undefined ? "done" : "upcoming";
            return (
              <li key={step} className="relative flex gap-4 pb-6 last:pb-0">
                {i < steps.length - 1 && (
                  <span
                    className={`absolute left-[13px] top-7 h-[calc(100%-24px)] w-0.5 ${
                      state === "done" ? "bg-emerald-400" : "bg-slate-200"
                    }`}
                    aria-hidden="true"
                  />
                )}
                <span
                  className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    state === "done"
                      ? "bg-emerald-500 text-white"
                      : state === "current"
                        ? "bg-brand-gradient text-white ring-4 ring-blue-100"
                        : "bg-slate-200 text-slate-500"
                  }`}
                >
                  {state === "done" ? "✓" : i + 1}
                </span>
                <div className="min-w-0 pt-0.5">
                  <p
                    className={`text-sm ${
                      state === "current"
                        ? "font-bold text-slate-900"
                        : state === "done"
                          ? "font-semibold text-slate-800"
                          : "text-slate-400"
                    }`}
                  >
                    {dealStatusLabels[step]}
                    {state === "current" && deal.status !== "completed" && (
                      <span className="badge ml-2 bg-blue-100 text-blue-800">Current step</span>
                    )}
                  </p>
                  {at && <p className="mt-0.5 text-xs text-slate-400">{formatDateTime(at)}</p>}
                  {step === "service_delivered" && deal.autoCompleteAt && deal.status === "service_delivered" && (
                    <p className="mt-0.5 text-xs text-slate-400">
                      Auto-completes {formatDateTime(deal.autoCompleteAt)} if not confirmed first.
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </div>

      {/* Next action */}
      {!isTerminal && (
        <div className="card mt-6 border-brand-blue/30 p-6">
          <h2 className="font-bold text-slate-900">Next action</h2>

          {/* ---- Service deal actions ---- */}
          {isService && isBuyer && deal.status === "awaiting_payment" && (
            <p className="mt-4 text-sm text-slate-600">
              Please pay {formatUsd(dealEscrowAmount(deal))} into escrow using the method our team
              confirms in the chat below, then share your payment reference. The seller starts once
              payment is held.
            </p>
          )}
          {isService && isSeller && deal.status === "awaiting_payment" && (
            <p className="mt-4 text-sm text-slate-600">
              A buyer ordered your service. Please wait until the payment is held in escrow before
              starting work — we will notify you.
            </p>
          )}
          {isService && isSeller && deal.status === "payment_held" && (
            <div className="mt-4">
              <p className="text-sm text-slate-600">
                Payment is held in escrow. Start work, and deliver in this chat when ready.
              </p>
              <button
                type="button"
                className="btn-primary mt-4"
                onClick={() => advanceDeal(deal.id, "service_in_progress")}
              >
                Start work
              </button>
            </div>
          )}
          {isService && isSeller && deal.status === "service_in_progress" && (
            <div className="mt-4">
              <p className="text-sm text-slate-600">
                Share the finished work in the chat below, then mark the order delivered. The buyer
                has {siteConfig.serviceAutoCompleteDays} days to confirm before it completes automatically.
              </p>
              <button type="button" className="btn-primary mt-4" onClick={() => deliverService(deal.id)}>
                Mark delivered
              </button>
            </div>
          )}
          {isService && isBuyer && (deal.status === "payment_held" || deal.status === "service_in_progress") && (
            <p className="mt-4 text-sm text-slate-600">
              Your payment is held safely in escrow and the seller is working on your order
              {service ? ` (typical delivery: ${service.deliveryDays} day${service.deliveryDays === 1 ? "" : "s"})` : ""}.
              Delivery happens right here in the chat.
            </p>
          )}
          {isService && isBuyer && deal.status === "service_delivered" && (
            <div className="mt-4">
              <p className="text-sm text-slate-600">
                The seller delivered your order in the chat. Check it over, then confirm receipt to
                release payment. If you do nothing, the order completes automatically
                {deal.autoCompleteAt ? ` on ${formatDate(deal.autoCompleteAt)}` : ""}.
              </p>
              <button type="button" className="btn-primary mt-4" onClick={() => confirmService(deal.id)}>
                Confirm receipt &amp; release payment
              </button>
            </div>
          )}
          {isService && isSeller && deal.status === "service_delivered" && (
            <p className="mt-4 text-sm text-slate-600">
              Delivered. The buyer is checking your work — payment releases when they confirm, or
              automatically{deal.autoCompleteAt ? ` on ${formatDate(deal.autoCompleteAt)}` : ""}.
            </p>
          )}

          {/* ---- Instant deal actions ---- */}
          {isInstant && isBuyer && deal.status === "awaiting_payment" && (
            <p className="mt-4 text-sm text-slate-600">
              This channel is pre-verified for Instant Buy. Pay {formatUsd(dealEscrowAmount(deal))}{" "}
              into escrow and access is granted within minutes of payment confirmation.
            </p>
          )}
          {isInstant && isBuyer && deal.status === "payment_held" && (
            <p className="mt-4 text-sm text-slate-600">
              Payment confirmed. Our team is granting you access to the channel now.
            </p>
          )}
          {isInstant && isSeller && deal.status !== "buyer_confirmed" && (
            <p className="mt-4 text-sm text-slate-600">
              Your pre-verified channel is being transferred instantly. Our agent handles the
              handover — please stay available in the chat.
            </p>
          )}

          {/* ---- Standard / fee-only channel actions ---- */}
          {!isService && !isInstant && isSeller && deal.status === "pending_seller" && (
            <div className="mt-4">
              <p className="text-sm text-slate-600">
                {buyer?.name ?? "A buyer"} wants to buy your channel for {formatUsd(deal.price)}.
                Accept the deal to move to the payment step, or decline to cancel it.
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => advanceDeal(deal.id, "awaiting_payment")}
                >
                  Accept deal
                </button>
                <button
                  type="button"
                  className="btn-danger"
                  onClick={() => advanceDeal(deal.id, "cancelled")}
                >
                  Decline
                </button>
              </div>
            </div>
          )}

          {!isService && !isInstant && isBuyer && deal.status === "pending_seller" && (
            <p className="mt-4 text-sm text-slate-600">
              Your request has been sent to the seller. Once they accept, you will be asked to
              pay into escrow here. Nothing is charged yet.
            </p>
          )}

          {!isService && isBuyer && deal.status === "awaiting_payment" && !isInstant && (
            <div className="mt-4">
              <h3 className="text-sm font-bold text-slate-900">I have sent the payment</h3>
              <p className="mt-2 text-sm text-slate-600">
                This deal uses manual escrow in Phase 1. Please pay{" "}
                <span className="font-semibold text-slate-900">{formatUsd(dealEscrowAmount(deal))}</span>{" "}
                using the payment method our team confirms with you in the deal chat below, then
                share your payment reference in the chat. Our admin checks the payment and marks
                it as held in escrow — the transfer only begins after that.
              </p>
              <button type="button" className="btn-primary mt-4" disabled>
                Waiting for admin to confirm payment
              </button>
            </div>
          )}

          {!isService && !isInstant && isSeller && deal.status === "awaiting_payment" && (
            <p className="mt-4 text-sm text-slate-600">
              You accepted the deal. The buyer is now paying into escrow. Please do not transfer
              anything yet — we will notify you as soon as the payment is safely held.
            </p>
          )}

          {!isService && !isInstant && isSeller && deal.status === "payment_held" && (
            <div className="mt-4">
              <h3 className="text-sm font-bold text-slate-900">Invite the escrow agent as channel owner</h3>
              <p className="mt-2 text-sm text-slate-600">
                The buyer&apos;s payment is now held safely in escrow. Please invite the{" "}
                {siteConfig.name} escrow agent as an owner of your channel&apos;s Brand Account —
                our team will share the agent&apos;s email in the chat below. Once the agent is
                in place, our admin will mark the next step.
              </p>
            </div>
          )}

          {!isService && !isInstant && isBuyer && (deal.status === "payment_held" || deal.status === "transfer_invite") && (
            <p className="mt-4 text-sm text-slate-600">
              {deal.status === "payment_held"
                ? "Your payment is safely held in escrow. The seller is now inviting our escrow agent as a channel owner so the transfer can begin."
                : "Our escrow agent is now an owner on the channel. Next, you will receive manager access so you can review the channel before the ownership waiting period starts."}
            </p>
          )}

          {!isService && !isInstant && isSeller && (deal.status === "transfer_invite" || deal.status === "buyer_review") && (
            <p className="mt-4 text-sm text-slate-600">
              {deal.status === "transfer_invite"
                ? "Our agent has been invited as an owner. Our team will now give the buyer manager access to review the channel."
                : "The buyer is reviewing the channel with manager access. Please stay available in the chat in case they have questions — ownership has not moved yet."}
            </p>
          )}

          {!isService && !isInstant && isBuyer && deal.status === "buyer_review" && (
            <p className="mt-4 text-sm text-slate-600">
              You now have manager access to the channel. Please review the analytics, content
              and settings carefully. When you are satisfied, tell us in the chat and our admin
              will start the {siteConfig.transferWaitDays}-day ownership waiting period.
            </p>
          )}

          {!isService && !isInstant && isBuyer && deal.status === "transfer_waiting" && (
            <div className="mt-4">
              <p className="text-sm text-slate-600">
                The {siteConfig.transferWaitDays}-day ownership waiting period is running. Once
                YouTube lets you become the primary owner of the Brand Account, set yourself as
                primary owner, remove the other owners, then confirm below so escrow can be
                released to the seller.
              </p>
              <button
                type="button"
                className="btn-primary mt-4"
                onClick={() => advanceDeal(deal.id, "buyer_confirmed")}
              >
                Confirm I am primary owner
              </button>
            </div>
          )}

          {!isService && !isInstant && isSeller && deal.status === "transfer_waiting" && (
            <p className="mt-4 text-sm text-slate-600">
              The {siteConfig.transferWaitDays}-day ownership waiting period is running. After
              it ends, the buyer becomes the primary owner and confirms here — then your escrow
              payment is released.
            </p>
          )}

          {!isService && deal.status === "buyer_confirmed" && !isAdmin && (
            <p className="mt-4 text-sm text-slate-600">
              {isBuyer
                ? isInstant
                  ? "You now have access to the channel. Our admin will release the escrow payment to the seller and complete the deal."
                  : "You have confirmed full ownership. Our admin will now release the escrow payment to the seller and complete the deal."
                : "The buyer has confirmed full ownership. Our admin is releasing your escrow payment to complete the deal."}
            </p>
          )}

          {/* Admin actions */}
          {isAdmin && (
            <div className="mt-5 border-t border-slate-100 pt-5">
              <h3 className="text-sm font-bold uppercase tracking-wide text-slate-500">Admin actions</h3>
              <div className="mt-3 flex flex-wrap gap-3">
                {deal.status === "awaiting_payment" && (
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => advanceDeal(deal.id, "payment_held")}
                  >
                    Confirm payment received
                  </button>
                )}
                {isService && deal.status === "payment_held" && (
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => advanceDeal(deal.id, "service_in_progress")}
                  >
                    Mark work started
                  </button>
                )}
                {isService && deal.status === "service_in_progress" && (
                  <button type="button" className="btn-primary" onClick={() => deliverService(deal.id)}>
                    Mark delivered
                  </button>
                )}
                {isService && deal.status === "service_delivered" && (
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => advanceDeal(deal.id, "completed")}
                  >
                    Confirm &amp; complete
                  </button>
                )}
                {isInstant && deal.status === "payment_held" && (
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => advanceDeal(deal.id, "buyer_confirmed")}
                  >
                    Grant instant access
                  </button>
                )}
                {!isService && !isInstant && deal.status === "payment_held" && (
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => advanceDeal(deal.id, "transfer_invite")}
                  >
                    Mark agent invited
                  </button>
                )}
                {!isService && !isInstant && deal.status === "transfer_invite" && (
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => advanceDeal(deal.id, "buyer_review")}
                  >
                    Give buyer review access
                  </button>
                )}
                {!isService && !isInstant && deal.status === "buyer_review" && (
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => advanceDeal(deal.id, "transfer_waiting")}
                  >
                    Start {siteConfig.transferWaitDays}-day wait
                  </button>
                )}
                {deal.status === "buyer_confirmed" && (
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => advanceDeal(deal.id, "completed")}
                  >
                    Release escrow &amp; complete
                  </button>
                )}
                {refundable.includes(deal.status) && (
                  <button
                    type="button"
                    className="btn-danger"
                    onClick={() => advanceDeal(deal.id, "refunded")}
                  >
                    Refund buyer
                  </button>
                )}
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => advanceDeal(deal.id, "cancelled")}
                >
                  Cancel deal
                </button>
              </div>
              <p className="mt-3 text-xs text-slate-500">
                Admin advances each escrow step after checking it in the chat{isService ? "" : " and on the channel"}.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Review prompt */}
      {deal.status === "completed" && isBuyer && !myReview && !reviewSent && (
        <form onSubmit={handleReview} className="card mt-6 p-6">
          <h2 className="font-bold text-slate-900">Leave a review</h2>
          <p className="mt-1 text-sm text-slate-500">
            How was {isService ? "this service" : `buying from ${seller?.name ?? "this seller"}`}? Your review helps other buyers.
          </p>
          <div className="mt-4 flex items-center gap-1" role="radiogroup" aria-label="Star rating">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                aria-label={`${n} star${n === 1 ? "" : "s"}`}
                onClick={() => setReviewRating(n)}
                className={`text-2xl leading-none ${n <= reviewRating ? "text-amber-500" : "text-slate-300"}`}
              >
                ★
              </button>
            ))}
            <span className="ml-2 text-sm font-semibold text-slate-700">{reviewRating}/5</span>
          </div>
          <input
            className="input mt-4"
            placeholder="Review headline"
            value={reviewTitle}
            onChange={(e) => setReviewTitle(e.target.value)}
            required
          />
          <textarea
            className="input mt-3"
            rows={3}
            placeholder="What went well? Was everything as described?"
            value={reviewText}
            onChange={(e) => setReviewText(e.target.value)}
            required
          />
          <div className="mt-4">
            <p className="text-sm font-semibold text-slate-700">
              What stood out? <span className="font-normal text-slate-500">(optional)</span>
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {REVIEW_TAGS.map((tag) => {
                const selected = reviewTags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    aria-pressed={selected}
                    onClick={() =>
                      setReviewTags((prev) =>
                        selected ? prev.filter((t) => t !== tag) : [...prev, tag]
                      )
                    }
                    className={`rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
                      selected
                        ? "bg-[#2952FF] text-white"
                        : "bg-app-secondaryBg text-app-accentText hover:opacity-80"
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>
          <button type="submit" className="btn-primary mt-4">
            Publish review
          </button>
        </form>
      )}
      {(reviewSent || myReview) && deal.status === "completed" && isBuyer && (
        <div className="card mt-6 p-6 text-sm text-slate-600">
          <span className="font-semibold text-slate-900">Thank you for your review.</span>{" "}
          {myReview ? `“${myReview.title}” — ${myReview.rating}/5 stars.` : "It is now live on the seller's profile."}
        </div>
      )}

      {/* How it works explainer */}
      <div className="card mt-6 p-6">
        <h2 className="font-bold text-slate-900">
          {isService ? "How service orders work" : isInstant ? "How Instant Buy works" : "How the ownership transfer works"}
        </h2>
        {isService ? (
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-slate-600">
            <li>The buyer pays into escrow first — the money is secured before work begins.</li>
            <li>The seller delivers the finished work right here in the deal chat.</li>
            <li>The buyer confirms receipt, or the order completes automatically after {siteConfig.serviceAutoCompleteDays} days.</li>
            <li>Only then is the escrow released to the seller.</li>
          </ol>
        ) : isInstant ? (
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-slate-600">
            <li>The buyer pays into escrow (the buyer covers the escrow fee on Instant Buy).</li>
            <li>Because this channel was pre-verified, access is granted within minutes.</li>
            <li>Our admin releases the escrow payment to the seller and completes the deal.</li>
          </ol>
        ) : (
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-slate-600">
            <li>The buyer pays into escrow first — the money is secured before anything moves.</li>
            <li>The seller invites our escrow agent as an owner of the channel&apos;s Brand Account.</li>
            <li>The buyer receives manager access and reviews the channel&apos;s analytics and content.</li>
            <li>
              YouTube requires a {siteConfig.transferWaitDays}-day waiting period before a new owner
              can become the primary owner of a Brand Account, so the deal waits safely in escrow
              during this window.
            </li>
            <li>The buyer becomes primary owner, confirms here, and only then is the escrow released to the seller.</li>
          </ol>
        )}
      </div>

      {/* Chat */}
      <div className="card mt-6 p-6">
        <h2 className="font-bold text-slate-900">Deal chat</h2>
        <p className="mt-1 text-xs text-slate-500">
          Our team can see this chat and will help if anything goes wrong.
          {isService && " Service delivery happens here — share files and links in this chat."}
        </p>

        <div className="mt-5 space-y-4">
          {messages.length === 0 ? (
            <p className="rounded-lg bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">
              No messages yet. Say hello and ask any questions about the {isService ? "order" : "channel or the transfer"}.
            </p>
          ) : (
            messages.map((m) => {
              const sender = userById(m.senderId);
              const mine = m.senderId === user.id;
              return (
                <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 sm:max-w-[75%] ${
                      mine ? "bg-brand-gradient text-white" : "bg-slate-100 text-slate-800"
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`text-xs font-bold ${mine ? "text-white" : "text-slate-900"}`}>
                        {sender?.name ?? "Unknown user"}
                      </span>
                      {sender?.role === "admin" && (
                        <span className="badge bg-violet-600 text-white">{siteConfig.name} team</span>
                      )}
                      <span className={`text-[11px] ${mine ? "text-white/70" : "text-slate-400"}`}>
                        {formatDateTime(m.at)}
                      </span>
                    </div>
                    <p className="mt-1 whitespace-pre-wrap text-sm">{m.text}</p>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <form onSubmit={handleSend} className="mt-5 flex gap-2">
          <input
            type="text"
            className="input flex-1"
            placeholder="Write a message…"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            aria-label="Deal chat message"
          />
          <button type="submit" className="btn-primary shrink-0" disabled={!message.trim()}>
            Send
          </button>
        </form>
      </div>

      {/* History */}
      <div className="card mt-6 p-6">
        <h2 className="font-bold text-slate-900">History</h2>
        <ul className="mt-4 space-y-3">
          {deal.history.map((h, i) => (
            <li key={`${h.status}-${h.at}-${i}`} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
              <span className="font-semibold text-slate-900">{dealStatusLabels[h.status]}</span>
              <span className="text-slate-500">by {h.by}</span>
              <span className="text-xs text-slate-400">{formatDateTime(h.at)}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
