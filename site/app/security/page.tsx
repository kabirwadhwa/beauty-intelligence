import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Contact } from '@/components/contact-section';
import { Nav } from '@/components/nav';
import { Section } from '@/components/ui';
import { ASK, BRAND } from '@/lib/brand';

export const metadata: Metadata = {
  title: 'Security and data protection',
  description: 'For DPOs and IT reviewers: which data is read, how card numbers are coded, what reaches the AI, and what is not in place yet.',
};

/* Written from docs/SECURITY.md, docs/PRODUCTION.md, docs/ARCHITECTURE.md and the code. Change those first, then this page. */
const SUMMARY: [string, string][] = [
  ['Your role and ours', 'You are the data controller. We are the processor, under a data processing agreement (DPA).'],
  ['Data we read', 'Till lines, and six columns of your customer file. Names, emails, phone numbers and postal addresses are not needed and not read.'],
  ['Card numbers', 'Replaced by a code when a file is loaded into the database, with a key that belongs to you alone.'],
  ['Separation', 'One database file and one key per retailer. They are never combined.'],
  ['AI provider', `${ASK} uses Claude, by Anthropic.`],
  ['Certifications', 'None. No ISO 27001, no SOC 2, and no penetration test yet.'],
];
const TODAY: [string, ReactNode][] = [
  ['Pseudonymisation', 'Card numbers pass through HMAC-SHA256 with a per-retailer key before they are stored in the database. The same card gets a different code at two retailers. Coded data is still personal data under GDPR.'],
  ['Customer file', 'Six columns are read: CRM user id, CRM customer id, web id, card number, segment and preferred store. Any other column in the file is ignored.'],
  ['Isolation', 'Each retailer has its own database file. The API works out the retailer from the key it is called with, so there is no retailer setting to alter.'],
  ['What screens hold', 'Dashboards and the API read a separate file of totals and product data, with no customer rows.'],
  ['API keys', 'Random 256-bit keys, shown once and stored as SHA-256 hashes. They can expire, be revoked one by one, and are rate-limited.'],
  ['Roles', 'Viewer, analyst and admin. Each route states the lowest role it accepts. Platform keys cannot read a retailer’s data.'],
  ['Traceability', 'Each file loaded is logged with its hash, and each run writes a decision log with coded customer ids.'],
];
const PLANNED: [string, string, string][] = [
  ['Hosting', 'Google Cloud in the EU, one storage area per retailer', 'Planned, not live'],
  ['Keys in a secret manager', 'Keys are files with restricted permissions today', 'Planned'],
  ['Penetration test', 'API keys and separation between retailers', 'Before go-live'],
  ['Backups', 'Keys and data, proven by a restore', 'Before go-live'],
  ['Retention of raw extracts', '25 months', 'Proposed, to agree in the DPA'],
  ['Retention of recommendations and decision logs', '13 months', 'Proposed, to agree in the DPA'],
  ['Automatic deletion', 'Scheduled jobs that apply those periods', 'Before go-live'],
  ['Erasure requests', 'Remove the customer record and rebuild', 'Process to agree in the DPA'],
];
const NEED = [
  { t: 'A till extract', d: 'CSV or Excel (.xlsx), one row per ticket line: ticket, date, store, card number, product, quantity, amount and promotion.' },
  { t: 'A customer file', d: 'CSV with the six columns listed above. Please remove the others before you send it.' },
  { t: 'An agreed way to send them', d: 'To be settled with your IT team. Never by email.' },
];
const OPEN = ['No legal entity is published yet. The DPA, the sub-processor list with locations, and the other legal pages will come with it.', 'Production hosting is not live, so there is no uptime or recovery commitment to quote.', `${ASK} keeps its own working copy of the data. It includes the link from coded ids to card numbers, so that it can build store lists.`, 'The held-back comparison is built. It has not yet been run on a live campaign.'];

const H = ({ children }: { children: ReactNode }) => <h2 className="t-h3 min-w-0 max-w-[16ch]">{children}</h2>;
const cell = 'py-4 pr-6 align-top max-md:block max-md:py-0 max-md:pr-0';

export default function Page() {
  return (
    <>
      <Nav />
      <main id="main">
        <Section pad={96}>
          <h1 className="t-h1 max-w-[14ch]">Security, for the people who sign it off</h1>
          <p className="t-lead mt-5 max-w-[58ch] text-muted">Written for your DPO and your IT reviewer. It separates what works today from what is planned, and says what is missing.</p>
          <dl className="mt-14 grid gap-x-12 md:grid-cols-2">
            {SUMMARY.map(([t, d]) => <div key={t} className="min-w-0 border-t border-line py-5"><dt className="t-small text-muted">{t}</dt><dd className="mt-1 text-[17px] leading-[1.45] tracking-[-0.02em] text-ink">{d}</dd></div>)}
          </dl>
        </Section>

        <Section pad={80} tone="fill">
          <div className="grid gap-10 lg:grid-cols-[4fr_8fr]">
            <H>What works today</H>
            <dl className="min-w-0 border-b border-line">
              {TODAY.map(([t, d]) => <div key={t} className="grid gap-1 border-t border-line py-5 sm:grid-cols-[11rem_1fr] sm:gap-6"><dt className="min-w-0 text-[17px] tracking-[-0.03em] text-ink">{t}</dt><dd className="t-body min-w-0 text-muted">{d}</dd></div>)}
            </dl>
          </div>
        </Section>

        <Section pad={112}>
          <H>Where customers can be identified</H>
          <div className="mt-10 grid gap-12 md:grid-cols-2">
            <div className="min-w-0">
              <h3 className="t-sub">Contact lists</h3>
              <p className="t-body mt-3 text-muted">A contact list exists to reach people, so it contains identifiers: your CRM’s user and customer ids, and the card number on lists made for stores through {ASK}. It also carries the segment, the reason for contact and a suggested product. Lists leave as files, to you. Treat them as personal data.</p>
            </div>
            <div className="min-w-0">
              <h3 className="t-sub">Marketing consent</h3>
              <p className="t-body mt-3 text-muted">{BRAND} does not hold consent and does not check it. Your CRM applies opt-ins and opt-outs by channel when you send. For a store list, apply them before the file leaves head office. Customers also need to have consented to advertising before any list goes to an ad platform.</p>
            </div>
          </div>
        </Section>

        <Section pad={64} tone="ink">
          <h2 className="t-h3 max-w-[20ch] text-white">What reaches the AI</h2>
          <p className="t-lead mt-5 max-w-[60ch] text-white">{ASK} writes code that runs on your data in the browser, then sends the results to Claude to read. Anthropic is therefore a sub-processor.</p>
          <ul className="mt-10 grid gap-8 md:grid-cols-3">
            {[['Sent', 'The question, earlier messages in the chat, your definitions, the code, and what that code prints. Most results are totals.'], ['Can be sent', 'Rows about a customer, if a question or a list leads the code to print them. Files and pictures added to the chat can be read too.'], ['Not done', 'The data set is not sent whole. The assistant cannot send messages, and its connectors to ad and analytics tools are limited to reading.']].map(([t, d]) => <li key={t} className="min-w-0 border-t border-white/25 pt-5"><h3 className="t-sub text-white">{t}</h3><p className="t-body mt-2 text-white">{d}</p></li>)}
          </ul>
        </Section>

        <Section pad={96}>
          <H>Planned, or agreed in the contract</H>
          <table className="mt-10 w-full border-collapse text-left">
            <thead className="max-md:sr-only"><tr className="t-small text-muted">{['Item', 'Detail', 'Status'].map((t) => <th key={t} scope="col" className="pb-3 pr-6 font-normal">{t}</th>)}</tr></thead>
            <tbody>
              {PLANNED.map(([a, b, c]) => (
                <tr key={a} className="border-t border-line max-md:block max-md:py-4">
                  <th scope="row" className={`${cell} text-[17px] font-normal leading-[1.4] tracking-[-0.03em] text-ink md:w-[34%]`}>{a}</th>
                  <td className={`${cell} t-body text-muted`}>{b}</td>
                  <td className={`${cell} t-body text-ink md:w-[26%]`}>{c}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>

        <Section pad={80} tone="fill">
          <div className="grid gap-16 lg:grid-cols-2">
            <div className="min-w-0">
              <H>What we need from you</H>
              <p className="t-body mt-4 text-muted">Two files. No connection to your systems, and no write access to start.</p>
              <ul className="mt-6 border-b border-line">{NEED.map((n) => <li key={n.t} className="border-t border-line py-4"><h3 className="text-[17px] tracking-[-0.03em]">{n.t}</h3><p className="t-body mt-1 text-muted">{n.d}</p></li>)}</ul>
            </div>
            <div className="min-w-0">
              <H>Open items</H>
              <p className="t-body mt-4 text-muted">What a reviewer should hold us to.</p>
              <ul className="mt-6 border-b border-line">{OPEN.map((o) => <li key={o} className="t-body border-t border-line py-4 text-ink">{o}</li>)}</ul>
            </div>
          </div>
        </Section>
        <Contact pad={64} title="Send us your security questions." />
      </main>
    </>
  );
}
