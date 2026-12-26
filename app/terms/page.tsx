import Link from "next/link";
import { siteConfig } from "@/lib/config";

export const metadata = {
  title: `Terms and Conditions — ${siteConfig.name}`,
  description: `Terms and conditions for using ${siteConfig.name}.`,
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="text-xl font-extrabold text-app-text">{title}</h2>
      <div className="mt-3 space-y-3 text-[15px] leading-7 text-app-text/80">{children}</div>
    </section>
  );
}

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-14">
      <p className="text-xs font-bold uppercase tracking-widest text-app-accentText">Legal</p>
      <p className="mt-1 text-xs text-app-muted">Effective date / last updated: December 19, 2026</p>
      <h1 className="mt-2 text-[30px] font-extrabold leading-tight text-app-text sm:text-4xl">Terms and Conditions</h1>
      <p className="mt-4 text-[15px] leading-7 text-app-text/80">
        ChaneelSwap (chaneelswap.com) provides the Services described in these Terms. “You” means the person using ChaneelSwap.
        By using ChaneelSwap, you agree to these Terms. If you do not agree, do not use the Services.
      </p>
      <p className="mt-3 text-[15px] leading-7 text-app-text/80">
        These Terms cover the marketplace, accounts, balances, deal chats and tools. They are between you and ChaneelSwap,
        not between ChaneelSwap and the parties to a sale. A sale is a contract between the Buyer and Seller. ChaneelSwap
        is not a party to that contract.
      </p>

      <Section title="1. ChaneelSwap's role">
        <p>ChaneelSwap is a marketplace for YouTube channels and YouTube-related services. Listings are offered by individual Sellers. ChaneelSwap does not own, create or supply the listed channel or service.</p>
        <p>ChaneelSwap acts only as an intermediary to organise marketplace deals, provide deal tools and support both sides. It does not hold funds or act as a bank or escrow custodian. All payments are processed by independent third-party providers.</p>
        <p>YouTube is a trademark of Google LLC. ChaneelSwap is not affiliated with, endorsed or approved by YouTube or Google. ChaneelSwap uses YouTube API Services and you agree to the YouTube Terms of Service. Data handling is described in our <Link href="/privacy" className="font-semibold text-app-accentText underline">Privacy Policy</Link>.</p>
      </Section>

      <Section title="2. Your account">
        <p>You must be 18 or older, provide accurate and complete information, keep your account details secure, and maintain only one personal account. Do not share or use another person's account. Notify support immediately of unauthorised activity.</p>
      </Section>

      <Section title="3. Identity verification">
        <p>Every Seller must complete identity verification before listing. Buyers must verify when required for card top-ups reaching USD 500 or before a withdrawal. ChaneelSwap or its payment and verification providers may request additional information at any time for AML or legal compliance.</p>
      </Section>

      <Section title="4. Acceptable use">
        <p>Use ChaneelSwap lawfully and follow YouTube rules. Do not sell a channel you do not own, misrepresent listing data, manipulate prices or reviews, hold multiple accounts, collect another user's data, move deals off the platform, attack the platform, or share account credentials.</p>
        <p>Do not use ChaneelSwap if you are in or accessing it from a comprehensively sanctioned jurisdiction or are subject to a sanctions restriction.</p>
      </Section>

      <Section title="5. Enforcement">
        <p>We may remove listings, suspend or terminate accounts, restrict functions, or hold balances while investigating fraud, chargebacks or legal violations. Reclaiming a sold channel or chargeback of a completed deal may result in permanent termination. No fines are imposed.</p>
      </Section>

      <Section title="6. Balance and payments">
        <p>All payments are processed by a regulated third-party payment provider. ChaneelSwap does not own or control deposited funds. Balance may be used only for marketplace listings and service fees. Withdrawals require identity verification and normally take up to 48 hours to process.</p>
        <p>Seller proceeds are credited to the Seller balance 7 calendar days after Completion. Provider and bank charges are paid by the User. Suspicious activity may be monitored and reported for AML or sanctions compliance.</p>
      </Section>

      <Section title="7. Channel transactions">
        <p>The Buyer pays the Listing price and Service Fee when a deal is formed. Within 24 hours, the Seller must invite ChaneelSwap's transaction agent to the Channel's Brand Account. The buyer receives Manager access and must complete Google authentication.</p>
        <p>During the 7-day Inspection Period, the Buyer may inspect the Channel without changing it. The first Channel Change made by the Buyer counts as acceptance and prevents cancellation. Completion occurs after the Inspection Period unless the deal is cancelled. Primary ownership then transfers to the Buyer and the Seller and Agent are removed.</p>
        <p>After Completion, Seller proceeds remain in the Seller's balance for the 7-day payout hold. Reclaim monitoring continues for 14 days after Completion.</p>
      </Section>

      <Section title="8. Service transactions">
        <p>The Buyer sets the deadline and the Seller must deliver the described service within it. The deal completes when the Buyer confirms receipt or automatically 3 calendar days after the deadline if no confirmation or dispute was opened.</p>
        <p>Before Completion, the Buyer may dispute non-delivery, partial delivery or mismatch with the Listing. The Agent may grant a full or partial refund. Hidden-information or access services may require a continuous screen recording for a refund.</p>
      </Section>

      <Section title="9. Fees and taxes">
        <p>The Buyer pays the Service Fee; the Seller pays no fee. Listing is free. The fee is fixed at deal formation and refunded together with the price if the deal cancels before Completion. ChaneelSwap invoices only the Service Fee; taxes on deal income or proceeds are the User's responsibility.</p>
      </Section>

      <Section title="10. As-is sales and final completion">
        <p>Every Channel and service is sold “as is”. The Inspection Period or pre-Completion dispute is the Buyer’s sole opportunity to inspect and cancel or dispute. All sales are final after Completion. No refunds are available after Completion for dissatisfaction, Listing discrepancies that could have been found during inspection, strikes, monetisation changes, suspension, termination or future policy changes.</p>
      </Section>

      <Section title="11. Disputes">
        <p>Open disputes in the deal chat while the deal is active. The Agent reviews evidence and may cancel the deal or complete it, and may issue a partial refund for services. A dispute pauses release of funds to the Seller. The Agent's decision determines fund disbursement, not separate legal claims between Users.</p>
      </Section>

      <Section title="12. Refunds">
        <p>Refunds are governed by these Terms and our <Link href="/refund" className="font-semibold text-app-accentText underline">Refund Policy</Link>. Cancelled funds are credited to the Buyer's ChaneelSwap balance. We do not issue refunds outside the balance method.</p>
      </Section>

      <Section title="13. Privacy">
        <p>Personal data is handled under our <Link href="/privacy" className="font-semibold text-app-accentText underline">Privacy Policy</Link>. We may disclose information to regulators or law enforcement where legally required and may share verified Seller identity data in fraud or reclaim cases.</p>
      </Section>

      <Section title="14. User content">
        <p>You retain ownership of content you submit but grant ChaneelSwap a non-exclusive, transferable, worldwide, irrevocable, royalty-free licence to host, use, reproduce, display and promote it to operate and market the Services. You are responsible for the accuracy and rights of your User Content.</p>
      </Section>

      <Section title="15. Platform rights">
        <p>You receive only a limited licence to use ChaneelSwap for personal marketplace purposes. You may not reverse engineer or copy it, scrape it, use bots or malware, build a competing service or infringe third-party rights. ChaneelSwap may change or discontinue features without liability.</p>
      </Section>

      <Section title="16. Indemnification">
        <p>You agree to defend and indemnify ChaneelSwap and its personnel from claims, damages and expenses arising from your use, dealings, User Content, breach of these Terms or violation of other people's rights.</p>
      </Section>

      <Section title="17. Disclaimers and limitation of liability">
        <p>ChaneelSwap is provided “as is” and “as available”. We do not guarantee Listing accuracy, future revenue, monetisation, Channel survival, uninterrupted service or outcome of disputes. To the extent permitted by law, our total liability is limited to the greater of Service Fees paid in the prior 12 months or USD 100.</p>
      </Section>

      <Section title="18. Termination and governing terms">
        <p>These Terms apply until you or we terminate use. Sections that by nature survive, including enforcement, payments, fees, final sales, disputes, indemnification and liability, remain effective after termination. Applicable law and the applicable Refund or Privacy Policy govern their own subjects.</p>
      </Section>

      <Section title="19. Changes">
        <p>We may update these Terms at any time and post the updated Last Updated date. Changes are not retroactive; a deal is governed by the Terms in force when it was formed.</p>
      </Section>

      <Section title="20. Contact">
        <p>Platform: ChaneelSwap · Website: https://chaneelswap.com · Email: <a href={`mailto:${siteConfig.supportEmail}`} className="font-semibold text-app-accentText underline">{siteConfig.supportEmail}</a></p>
      </Section>
    </div>
  );
}
