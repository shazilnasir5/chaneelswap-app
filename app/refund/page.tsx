import Link from "next/link";
import { siteConfig } from "@/lib/config";

export const metadata = {
  title: `Refund Policy — ${siteConfig.name}`,
  description: `Refund rules for ChaneelSwap channel and service deals.`,
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="text-xl font-extrabold text-app-text">{title}</h2>
      <div className="mt-3 space-y-3 text-[15px] leading-7 text-app-text/80">{children}</div>
    </section>
  );
}

export default function RefundPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-14">
      <p className="text-xs font-bold uppercase tracking-widest text-app-accentText">Legal</p>
      <p className="mt-1 text-xs text-app-muted">Effective date / last updated: December 18, 2026</p>
      <h1 className="mt-2 text-[30px] font-extrabold leading-tight text-app-text sm:text-4xl">Refund Policy</h1>
      <p className="mt-4 text-[15px] leading-7 text-app-text/80">
        This Refund Policy is part of the ChaneelSwap Terms of Service. Capitalised terms have the meanings given there.
        Questions can be sent to <a href={`mailto:${siteConfig.supportEmail}`} className="font-semibold text-app-accentText underline">{siteConfig.supportEmail}</a>.
      </p>

      <Section title="1. Summary">
        <p>Every Channel and service is sold by the Seller “as is”. Before Completion, the Buyer may cancel or dispute under this Policy. Cancelled funds return to the Buyer balance, including the Service Fee. After Completion, all sales are final.</p>
      </Section>

      <Section title="2. Channel transactions">
        <p>The 7-day Inspection Period begins when the Buyer accepts the Manager invitation and completes Google authentication. The Buyer must inspect inside YouTube Studio without changing the Channel.</p>
        <p>A Buyer can cancel during inspection for any reason only if no Channel Change has occurred. A Channel Change includes uploads, deletions, rebranding, AdSense changes or ownership/setting changes.</p>
        <p>If the Seller fails to invite the Agent within 24 hours, the Buyer may cancel unilaterally. On cancellation, the Channel remains with the Seller and the price plus Service Fee return to the Buyer balance.</p>
      </Section>

      <Section title="3. No refund after Channel Completion">
        <p>No refund is available after Completion for dissatisfaction, Listing discrepancies, strikes, demonetisation, suspension, policy changes or future Channel performance. Revoking the required Google authentication or letting the Inspection Period end also prevents cancellation.</p>
      </Section>

      <Section title="4. Service transactions">
        <p>Before Completion, the Buyer may dispute a service that was not delivered, was incomplete or did not match the Listing. The Agent may grant full or partial refund. Services involving hidden information or access data may require continuous screen-recorded evidence.</p>
        <p>No refund is available after the Buyer confirms service or after automatic confirmation.</p>
      </Section>

      <Section title="5. How refunds are processed">
        <ol className="list-decimal space-y-2 pl-5">
          <li>Open the issue through Cancel Deal or the deal-chat dispute process.</li>
          <li>The Agent pauses release of funds while the request is reviewed.</li>
          <li>The Agent may request evidence and aims to decide within 7 calendar days.</li>
          <li>Approved refunds are credited to the Buyer balance within 3 business days.</li>
          <li>Withdrawal provider or bank charges are paid by the Buyer.</li>
        </ol>
        <p>Refunds are not issued outside a credit to the Buyer’s ChaneelSwap balance.</p>
      </Section>

      <Section title="6. Chargebacks">
        <p>Do not dispute a payment used for a Completed transaction with a bank instead of using this Policy. Chargebacks for Completed deals violate the Terms and may result in permanent account termination and reporting to law enforcement where permitted.</p>
      </Section>

      <Section title="7. When no refund is issued">
        <ul className="list-disc space-y-1.5 pl-5">
          <li>The transaction is already Completed.</li>
          <li>The Buyer made a Channel Change before cancellation.</li>
          <li>The Buyer revoked required Google authentication during the deal.</li>
          <li>Required evidence or screen recording was not provided.</li>
          <li>The problem resulted from Buyer action or omission.</li>
          <li>The request was made after the active transaction period.</li>
        </ul>
      </Section>

      <Section title="8. Liability">
        <p>The Seller is responsible for Listing accuracy and statements. The Buyer is responsible for completing inspection and operating the Channel lawfully. ChaneelSwap is not responsible for YouTube or Google policy decisions or User disputes beyond disbursement of the held transaction funds.</p>
      </Section>

      <Section title="9. Changes and contact">
        <p>We may amend this Policy by publishing a new version. Amendments apply to transactions created after publication. Contact <a href={`mailto:${siteConfig.supportEmail}`} className="font-semibold text-app-accentText underline">{siteConfig.supportEmail}</a>.</p>
      </Section>

      <div className="mt-10 flex flex-wrap justify-center gap-3">
        <Link href="/how-to-buy" className="btn-primary">How buying works</Link>
        <Link href="/terms" className="btn-secondary">Terms of Service</Link>
      </div>
    </div>
  );
}
