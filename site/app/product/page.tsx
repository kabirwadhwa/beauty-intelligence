import type { Metadata } from 'next';
import { Contact } from '@/components/contact-section';
import { Nav } from '@/components/nav';
import { Button, Faq, Section, Shot, TextLink } from '@/components/ui';
import { ASK, BRAND } from '@/lib/brand';
import { SHOTS } from '@/lib/shots';

export const metadata: Metadata = {
  title: 'Product',
  description: 'Contact lists, a question box, a control room, rebuy timing and marketing checked against the tills, for beauty retailers.',
};

const REASONS = [
  ['Second visit', 'Came once, and has not been back'],
  ['Replenish', 'Bought something that is about to run out'],
  ['Win back', 'Used to buy, and stopped'],
  ['Christmas comeback', 'Bought last Christmas, not yet this one'],
];
const RETURNS = [
  ['A question', 'The answer, with a chart and a table'],
  ['A regular report', 'PowerPoint or Excel'],
  ['A group of customers', 'A contact list, as an Excel file'],
  ['A rule to remember', 'It is kept and used next time'],
];
const CLAIMS = [
  { t: 'What the platform claims', d: 'The sales Meta or the CRM credits to itself.' },
  { t: 'What Google Analytics sees', d: 'The orders it credits to the same campaigns.' },
  { t: 'What the tills hold', d: 'The tickets, in stores and online.' },
];
const LIMITS = [
  { t: 'It does not send messages', d: 'It builds the file. Your team checks consent, loads it in the CRM and sends.' },
  { t: 'It does not change ads', d: 'It reads the Meta Ads account. It never edits a campaign or a budget.' },
  { t: 'It has no stock or booking data yet', d: 'Those parts of the control room say what is missing.' },
  { t: 'It holds no security certification', d: 'The security page lists what is in place and what is not.' },
];
const QA = [
  { q: 'Can we correct it?', a: `Yes. Teach ${ASK} a definition, a format or a preference, and it applies it from then on.` },
  { q: 'Does it cover every product?', a: 'No. Rebuy timing needs enough people who bought the same product twice. Products without that history have none.' },
  { q: 'Can we take the data out?', a: 'Yes. Lists and tables leave as Excel files, and reports as PowerPoint.' },
  { q: 'Do stores need their own access?', a: 'Not to start. Head office makes one sheet per store and sends it.' },
];

function Pairs({ head, rows }: { head: [string, string]; rows: string[][] }) {
  return (
    <table className="w-full border-collapse text-left">
      <thead className="sr-only"><tr><th scope="col">{head[0]}</th><th scope="col">{head[1]}</th></tr></thead>
      <tbody>{rows.map(([a, b]) => (
        <tr key={a} className="border-t border-line align-top last:border-b">
          <th scope="row" className="w-[42%] py-4 pr-4 text-[17px] font-normal tracking-[-0.03em] text-ink">{a}</th>
          <td className="t-body py-4 text-muted">{b}</td>
        </tr>
      ))}</tbody>
    </table>
  );
}

export default function Product() {
  return (
    <>
      <Nav />
      <main id="main">
        <Section pad={80} className="text-center">
          <h1 className="t-h1 mx-auto max-w-[15ch]">Every ticket, read for who comes next.</h1>
          <p className="t-lead mx-auto mt-5 max-w-[50ch] text-muted">{BRAND} turns tills and loyalty cards into a ranked list of customers, and answers the questions that come after it.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3"><Button href="#contact">Book a demo</Button><Button href="/demo" kind="plain">Try the demo</Button></div>
          <Shot src={SHOTS.contactLists} alt="Contact lists: customers by reason, segment and brand, with the group held back" sizes="(min-width: 1248px) 1200px, 100vw" priority className="mt-14" />
        </Section>

        <Section pad={112} tone="fill" id="contact-lists">
          <div className="grid items-start gap-12 lg:grid-cols-2">
            <div className="min-w-0">
              <h2 className="t-h2 max-w-[13ch]">Who to contact next, and why</h2>
              <p className="t-lead mt-5 max-w-[44ch] text-muted">Each customer on a list has one reason to be there. The most likely to buy come first.</p>
              <div className="mt-10"><Pairs head={['Reason', 'What it means']} rows={REASONS} /></div>
              <p className="t-body mt-6 max-w-[52ch] text-muted">One customer in ten is held back and not contacted. Later till data shows what each group bought. {BRAND} builds the file; it does not send the messages.</p>
            </div>
            <Shot src={SHOTS.cardCrm} alt="Filters on the contact lists: reason, segment, brand and channel" sizes="(min-width: 1024px) 580px, 100vw" />
          </div>
        </Section>

        <Section pad={96} id="ask">
          <div className="text-center">
            <h2 className="t-h2">{ASK}</h2>
            <p className="t-lead mx-auto mt-5 max-w-[48ch] text-muted">Write a request as you would to a colleague. It reads the tickets and sends back something you can use.</p>
          </div>
          <Shot src={SHOTS.ask} alt="The question box, with regular reports one press away" sizes="(min-width: 1248px) 1000px, 100vw" className="mx-auto mt-12 max-w-[1000px]" />
          <div className="mx-auto mt-12 max-w-[1000px]"><Pairs head={['You ask for', 'You get']} rows={RETURNS} /></div>
        </Section>

        <Section pad={112} tone="ink" id="control-room">
          <div className="grid items-end gap-6 lg:grid-cols-2">
            <h2 className="t-h2 max-w-[14ch] text-white">A control room for twelve departments</h2>
            <p className="t-lead min-w-0 max-w-[46ch] text-white">What is happening, what can be done, and which decisions wait for a person. Parts with no data yet say so.</p>
          </div>
          <Shot src={SHOTS.controlRoom} alt="The control room: sources, this week’s figures and the decisions waiting" sizes="(min-width: 1248px) 1200px, 100vw" label={false} className="mt-12" />
          <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
            <p className="t-small min-w-0">Demo data. The retailer and the brands are made up.</p>
            <Button href="/demo" kind="onDark">Open it in the demo</Button>
          </div>
        </Section>

        <Section pad={80} id="rebuy">
          <div className="grid items-center gap-12 lg:grid-cols-[4fr_8fr]">
            <div className="min-w-0">
              <h2 className="t-h3">When a product is due again</h2>
              <p className="t-body mt-5 max-w-[52ch] text-muted">Rebuy timing comes from real repeat purchases: how many buyers came back for the same product, and after how many days. It tells you when to write, product by product.</p>
              <p className="t-body mt-4 max-w-[52ch] text-muted">Products with too few repeat buyers have no timing.</p>
            </div>
            <Shot src={SHOTS.rebuy} alt="Rebuy timing by product: buyers who came back and the usual number of days" sizes="(min-width: 1024px) 780px, 100vw" />
          </div>
        </Section>

        <Section pad={64} tone="fill" id="marketing">
          <h2 className="t-h2 max-w-[17ch]">Marketing, checked against the tills</h2>
          <Shot src={SHOTS.marketing} alt="Advertising results as claimed by the platform, beside Google Analytics" sizes="(min-width: 1248px) 1200px, 100vw" className="mt-12" />
          <dl className="mt-10 grid gap-8 md:grid-cols-3">{CLAIMS.map((c) => <div key={c.t} className="min-w-0"><dt className="t-sub text-ink">{c.t}</dt><dd className="t-body mt-2 text-muted">{c.d}</dd></div>)}</dl>
        </Section>

        <Section pad={96}>
          <h2 className="t-h2">What it does not do</h2>
          <ul className="mt-12 grid gap-x-12 md:grid-cols-2">{LIMITS.map((l) => <li key={l.t} className="min-w-0 border-t border-line py-6"><h3 className="t-sub">{l.t}</h3><p className="t-body mt-2 max-w-[52ch] text-muted">{l.d}</p></li>)}</ul>
          <div className="mt-2"><TextLink href="/security">Read the security page</TextLink></div>
        </Section>

        <Section pad={80}>
          <div className="grid gap-10 border-t border-line pt-12 lg:grid-cols-[4fr_7fr]">
            <h2 className="t-h3 max-w-[12ch]">Working with it</h2>
            <div className="min-w-0"><Faq items={QA} /></div>
          </div>
        </Section>

        <Contact pad={64} />
      </main>
    </>
  );
}
