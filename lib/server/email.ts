// Transactional email (Phase 2 Stage C) — SERVER ONLY.
//
// Provider: Resend REST API (https://resend.com) via plain
// fetch, no extra dependency. Env-gated: when RESEND_API_KEY
// or EMAIL_FROM is missing the module runs in log mode — it
// prints one line per email and sends nothing, so the demo
// preview and local dev behave exactly as before.
//
// Every send is fire-and-forget from the caller's point of
// view: sendEmail() never throws. A failed email must never
// break a money move in lib/server/escrow.ts.
//
// Templates are simple inline-styled HTML with ChaneelSwap
// branding (brand blue #2952FF / accent #135DFB from
// lib/config.ts) plus a plain-text version.
import { siteConfig } from "../config";

export function isEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || "https://chaneelswap.vercel.app").replace(/\/$/, "");
}

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export interface SendEmailInput {
  to: string | string[];
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
}

export interface SendEmailResult {
  sent: boolean;
  mode: "resend" | "log";
  error?: string;
}

/** Send one email. Never throws; log mode when unconfigured. */
export async function sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
  const to = (Array.isArray(input.to) ? input.to : [input.to]).filter(Boolean);
  if (to.length === 0) return { sent: false, mode: "log", error: "no_recipient" };
  if (!isEmailConfigured()) {
    console.log(`[email:log] to=${to.join(",")} subject="${input.subject}"`);
    return { sent: false, mode: "log" };
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM,
        to,
        subject: input.subject,
        html: input.html,
        text: input.text,
        ...(input.replyTo ? { reply_to: input.replyTo } : {}),
      }),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      console.error(`[email] Resend ${res.status}: ${detail.slice(0, 300)}`);
      return { sent: false, mode: "resend", error: `resend_${res.status}` };
    }
    return { sent: true, mode: "resend" };
  } catch (e) {
    console.error("[email] send failed:", e instanceof Error ? e.message : e);
    return { sent: false, mode: "resend", error: "send_failed" };
  }
}

// ------------------------------------------------------------
// Templates
// ------------------------------------------------------------
export interface EmailContext {
  /** Recipient display name. */
  name?: string;
  /** Formatted USD amount, e.g. "$350.00". */
  amount?: string;
  /** Deal id (used for the button link when path is absent). */
  dealId?: string;
  /** Site-relative path for the button, e.g. "/profile/balance". */
  path?: string;
  /** Extra detail lines shown under the main paragraph. */
  lines?: string[];
}

interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

function render(subject: string, heading: string, paragraphs: string[], ctx: EmailContext, cta: string): RenderedEmail {
  const link = `${siteUrl()}${ctx.path || (ctx.dealId ? `/deals/${ctx.dealId}` : "/")}`;
  const greeting = ctx.name ? `Hi ${ctx.name},` : "Hi,";
  const all = [greeting, ...paragraphs, ...(ctx.lines || [])];
  const text = [
    ...all,
    "",
    `${cta}: ${link}`,
    "",
    `— The ${siteConfig.name} team`,
    siteConfig.tagline,
  ].join("\n");
  const html = `<!doctype html>
<html><body style="margin:0;padding:0;background:#f4f6fb;font-family:Arial,Helvetica,sans-serif;color:#0B1323;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6fb;padding:24px 0;">
    <tr><td align="center">
      <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#ffffff;border-radius:16px;overflow:hidden;">
        <tr><td style="background:linear-gradient(90deg,#2952FF,#135DFB);padding:20px 28px;">
          <span style="color:#ffffff;font-size:20px;font-weight:bold;">${esc(siteConfig.name)}</span>
        </td></tr>
        <tr><td style="padding:28px;">
          <h1 style="margin:0 0 16px;font-size:20px;color:#0B1323;">${esc(heading)}</h1>
          ${all.map((p) => `<p style="margin:0 0 12px;font-size:15px;line-height:1.55;color:#333d52;">${esc(p)}</p>`).join("\n          ")}
          <p style="margin:22px 0 6px;">
            <a href="${esc(link)}" style="display:inline-block;background:#2952FF;color:#ffffff;text-decoration:none;font-weight:bold;font-size:15px;padding:12px 22px;border-radius:10px;">${esc(cta)}</a>
          </p>
          <p style="margin:18px 0 0;font-size:13px;color:#7a8499;">If the button does not work, open this link: ${esc(link)}</p>
        </td></tr>
        <tr><td style="padding:18px 28px;border-top:1px solid #e6eaf3;font-size:12px;color:#7a8499;">
          ${esc(siteConfig.tagline)}<br/>Questions? Reply to this email or contact ${esc(siteConfig.supportEmail)}.
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
  return { subject, html, text };
}

const amt = (ctx: EmailContext) => ctx.amount || "the deal amount";

/** All transactional templates, keyed by event name. */
export const emailTemplates = {
  welcome: (ctx: EmailContext) =>
    render(
      `Welcome to ${siteConfig.name}`,
      `Welcome to ${siteConfig.name}`,
      [
        "Your account is ready. You can now buy and sell YouTube channels with escrow-protected payments: the buyer's money is held safely until the channel transfer is complete.",
        "Sellers: complete identity verification (KYC) before your first listing can go live and before you can withdraw earnings.",
      ],
      { path: "/profile", ...ctx },
      "Open my account"
    ),

  dealCreatedBuyer: (ctx: EmailContext) =>
    render(
      "Payment held in escrow — your deal has started",
      "Payment held in escrow",
      [
        `Your ${amt(ctx)} is held safely in escrow. The seller now has 24 hours to invite our agent as Brand Account Owner.`,
        "If the seller does not invite our agent in time, the deal is cancelled automatically and the full amount returns to your balance.",
      ],
      ctx,
      "View deal"
    ),

  dealCreatedSeller: (ctx: EmailContext) =>
    render(
      "New funded deal — invite our agent within 24 hours",
      "New funded deal",
      [
        `A buyer funded ${amt(ctx)} in escrow for your channel. Please invite our agent as Brand Account Owner within 24 hours so the transfer can start.`,
        "If the invite is not sent in time, the deal is cancelled automatically and the buyer is refunded.",
      ],
      ctx,
      "View deal"
    ),

  dealAccepted: (ctx: EmailContext) =>
    render(
      "The seller accepted your deal",
      "Seller accepted your deal",
      [
        "The seller accepted and will invite our agent shortly. You will get another email when the 7-day inspection period starts.",
      ],
      ctx,
      "View deal"
    ),

  inviteSent: (ctx: EmailContext) =>
    render(
      "Inspection started — seller invited our agent",
      "Your 7-day inspection has started",
      [
        "The seller invited our agent as Brand Account Owner. You will receive manager access so you can inspect the channel for 7 days.",
        "Do not change the channel (name, videos, settings) during inspection unless you accept it — changing it can make the sale final.",
      ],
      ctx,
      "View deal"
    ),

  inspectionEnding: (ctx: EmailContext) =>
    render(
      "Your inspection period ends soon",
      "Inspection ending soon",
      [
        "The 7-day inspection period for this deal ends within about 24 hours. If everything looks good, confirm the deal; if there is a problem, open a dispute before the inspection ends.",
        "If you do nothing, the deal completes automatically when the inspection period ends and the sale becomes final.",
      ],
      ctx,
      "Review deal"
    ),

  dealCompletedBuyer: (ctx: EmailContext) =>
    render(
      "Deal completed — the channel is yours",
      "Deal completed",
      [
        "Ownership transfer is complete and this sale is now final. Thank you for using escrow protection.",
      ],
      ctx,
      "View deal"
    ),

  dealCompletedSeller: (ctx: EmailContext) =>
    render(
      "Deal completed — payout scheduled",
      "Deal completed",
      [
        `The deal is complete. Your ${amt(ctx)} will be credited to your balance 7 days after completion, and can then be withdrawn after KYC.`,
      ],
      ctx,
      "View deal"
    ),

  payoutReleased: (ctx: EmailContext) =>
    render(
      "Payout credited to your balance",
      "Payout credited",
      [
        `${amt(ctx)} was credited to your balance and can be withdrawn after KYC verification.`,
      ],
      { path: "/profile/balance", ...ctx },
      "View balance"
    ),

  withdrawalRequested: (ctx: EmailContext) =>
    render(
      "Withdrawal requested",
      "Withdrawal requested",
      [
        `We received your withdrawal request for ${amt(ctx)}. The amount has been reserved from your balance while our team reviews it.`,
        "You will get another email when it is approved and when it is paid.",
      ],
      { path: "/profile/balance", ...ctx },
      "View balance"
    ),

  withdrawalApproved: (ctx: EmailContext) =>
    render(
      "Withdrawal approved",
      "Withdrawal approved",
      [
        `Your withdrawal of ${amt(ctx)} was approved and will be processed within 48 hours.`,
      ],
      { path: "/profile/balance", ...ctx },
      "View balance"
    ),

  withdrawalPaid: (ctx: EmailContext) =>
    render(
      "Withdrawal paid",
      "Withdrawal paid",
      [
        `${amt(ctx)} was sent to your payout destination. Depending on the method, it may take some time to arrive.`,
      ],
      { path: "/profile/balance", ...ctx },
      "View balance"
    ),

  withdrawalRejected: (ctx: EmailContext) =>
    render(
      "Withdrawal rejected — amount returned",
      "Withdrawal rejected",
      [
        `Your withdrawal request was rejected and ${amt(ctx)} was returned to your balance. Contact support if you need help.`,
      ],
      { path: "/profile/balance", ...ctx },
      "View balance"
    ),

  disputeOpened: (ctx: EmailContext) =>
    render(
      "A dispute was opened on your deal",
      "Dispute opened",
      [
        "A dispute was opened on this deal, so it is frozen while our team reviews it. Timers and payouts are paused until an admin resolves it.",
        "Keep all communication in the deal chat so our team can review it.",
      ],
      ctx,
      "Open deal chat"
    ),
} as const;

export type EmailTemplateName = keyof typeof emailTemplates;

/** Render + send a template to one recipient. Never throws. */
export async function sendTemplateEmail(
  to: string,
  template: EmailTemplateName,
  ctx: EmailContext = {}
): Promise<SendEmailResult> {
  try {
    const rendered = emailTemplates[template](ctx);
    return await sendEmail({ to, ...rendered });
  } catch (e) {
    console.error("[email] template failed:", template, e instanceof Error ? e.message : e);
    return { sent: false, mode: "log", error: "template_failed" };
  }
}
