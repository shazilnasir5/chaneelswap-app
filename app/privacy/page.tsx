import { siteConfig } from "@/lib/config";

export const metadata = {
  title: `Privacy Policy — ${siteConfig.name}`,
  description: `How ${siteConfig.name} collects, uses and protects personal information.`,
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="text-xl font-extrabold text-app-text">{title}</h2>
      <div className="mt-3 space-y-3 text-[15px] leading-7 text-app-text/80">{children}</div>
    </section>
  );
}

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-14">
      <p className="text-xs font-bold uppercase tracking-widest text-app-accentText">Legal</p>
      <p className="mt-1 text-xs text-app-muted">Effective date: December 18, 2026</p>
      <h1 className="mt-2 text-[30px] font-extrabold leading-tight text-app-text sm:text-4xl">Privacy Policy</h1>
      <p className="mt-4 text-[15px] leading-7 text-app-text/80">
        This Privacy Policy explains how ChaneelSwap collects, uses and protects personal information when you use
        chaneelswap.com and the Service. By using the Service, you agree to the practices described below.
      </p>

      <Section title="1. Data Controller">
        <p>Platform: ChaneelSwap · Website: https://chaneelswap.com · Contact: <a href={`mailto:${siteConfig.supportEmail}`} className="font-semibold text-app-accentText underline">{siteConfig.supportEmail}</a></p>
      </Section>

      <Section title="2. Legal basis">
        <p>We process data to perform contracts, pursue legitimate interests such as marketplace security and improvement, comply with legal obligations, and, where required, obtain consent.</p>
      </Section>

      <Section title="3. Information we collect">
        <ul className="list-disc space-y-1.5 pl-5">
          <li>First name and last name, email address and account profile information.</li>
          <li>Identity-verification data collected through verification partners and payment providers.</li>
          <li>Payment and balance data, Seller payout details and transaction records.</li>
          <li>Listing content and messages in deal and support chats.</li>
          <li>Technical log data, IP address, browser type, visited pages, timestamps and diagnostics.</li>
        </ul>
      </Section>

      <Section title="4. How we use information">
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Provide, operate and maintain the marketplace.</li>
          <li>Create accounts, process transactions and manage balances.</li>
          <li>Respond to support requests and send account or deal notifications.</li>
          <li>Improve and secure the Service and comply with legal obligations.</li>
        </ul>
      </Section>

      <Section title="5. Cookies">
        <p><strong>Essential cookies</strong> support authentication and remember the cookie consent choice. <strong>Analytics cookies</strong> are activated only after explicit consent.</p>
        <p>You can change or withdraw cookie preferences using Cookie Settings in the footer.</p>
      </Section>

      <Section title="6. Analytics">
        <p>We may use Google Analytics through consent-controlled scripts to understand traffic and service usage. Rejecting analytics prevents analytics tracking scripts from loading.</p>
      </Section>

      <Section title="7. Storage and international transfers">
        <p>Data is stored on secure cloud infrastructure operated by hosting providers. Appropriate safeguards are used for international transfers and information is protected with technical and organisational controls.</p>
      </Section>

      <Section title="8. Service providers">
        <p>We use identity-verification, payment, hosting, email and analytics providers where needed to operate the Service. Providers receive only the data necessary for their function and must protect it.</p>
      </Section>

      <Section title="9. Google and YouTube data">
        <p>Google data is governed by Google's Privacy Policy and YouTube Terms. ChaneelSwap may access Google ID, email and read-only YouTube channel details for authentication and deal delivery checks.</p>
        <p>We do not upload, edit or delete YouTube content and never receive your Google password. Google and YouTube data is not used for advertising, profiling, selling or AI-model training.</p>
        <p>Public listing data may be read through YouTube Data API Services and refreshed at least every 30 days. Public channel state records are deleted no later than 30 days after creation.</p>
      </Section>

      <Section title="10. Data retention">
        <p>Account records remain while an account is active and for reasonable retention periods required for legal or dispute purposes. Transaction records may be retained for up to 7 years. Analytics data generally follows provider retention of up to 26 months.</p>
      </Section>

      <Section title="11. Your rights">
        <p>You may request access, correction, deletion, restriction, portability or objection, and may withdraw consent. Contact <a href={`mailto:${siteConfig.supportEmail}`} className="font-semibold text-app-accentText underline">{siteConfig.supportEmail}</a> to exercise a right.</p>
      </Section>

      <Section title="12. Security">
        <p>We use access controls and technical safeguards to protect personal information. No internet or storage system is completely secure, so use a strong unique password and keep your Google account protected.</p>
      </Section>

      <Section title="13. Breach notification">
        <p>If a qualifying breach occurs, we will notify affected users and relevant authorities without undue delay and, where feasible, within 72 hours.</p>
      </Section>

      <Section title="14. Links and age restriction">
        <p>The Service may link to external websites that have independent policies. ChaneelSwap is intended for users 18 or older.</p>
      </Section>

      <Section title="15. Changes">
        <p>We may update this policy and will post the revised Effective Date on this page.</p>
      </Section>

      <Section title="16. Contact">
        <p>Email: <a href={`mailto:${siteConfig.supportEmail}`} className="font-semibold text-app-accentText underline">{siteConfig.supportEmail}</a> · Platform: ChaneelSwap · Website: https://chaneelswap.com</p>
      </Section>
    </div>
  );
}
