import type { Metadata } from 'next';
import { Worked } from '@/components/audience/parts';
import { Contact } from '@/components/contact-section';
import { Nav } from '@/components/nav';
import { Button, Faq, Section, Shot } from '@/components/ui';
import { BRAND } from '@/lib/brand';
import { SHOTS } from '@/lib/shots';

export const metadata: Metadata = {
  title: 'For store teams',
  description: 'Each store’s own customers to call, best first, with what they bought and what to suggest. Plus every store against last year.',
};

const GET = [
  { t: 'A call list per store', d: 'The store’s own customers, best first, with their segment, why now, and a product to suggest. It opens in Excel and prints on paper.' },
  { t: 'A reason to pick up the phone', d: '“Your serum should be running low” is easier to say than “we have an offer”. The timing comes from the size of the product and the date it was bought.' },
  { t: 'The week, explained', d: 'When a store drops, see whether fewer people bought, each bought less, or last year had an offer this year does not.' },
];
const BACK = [
  { t: 'One table', d: 'Days open, tickets, average basket, discount and categories for each store, this year beside last year.' },
  { t: 'The likely cause', d: 'Said as likely, never as certain. Very large tickets that distort a week are pointed out.' },
  { t: 'One action each', d: 'Something the store can do next week, not a general comment.' },
];
const STEPS = [
  { t: 'Head office builds the sheets', d: 'One tab per store, as many names as the team can really call.' },
  { t: 'You call, or wait for the visit', d: 'Only customers who agreed to be contacted. Your CRM holds that answer, so it is applied before the sheet leaves head office.' },
  { t: 'The till keeps score', d: 'No form to fill in. If the customer comes back, the next till extract shows it.' },
];
const QA = [
  { q: 'Do store staff need an account?', a: 'No, and today they cannot have one. The sheets are files that head office sends. Access for stores is not built.' },
  { q: 'Does it track individual sellers?', a: 'No. It works by store and by customer. Nothing in it ranks or scores a member of staff.' },
  { q: 'What if the suggested product is out of stock?', a: 'It can happen: stock is not connected, so the suggestion is drawn from what sells now, not from your shelf. Use it as a starting point.' },
  { q: 'How does a customer end up on my list?', a: 'By the store they buy in. Customers who buy only online stay with the CRM team, and closed stores are left out.' },
];

export default function Page() {
  return (
    <>
      <Nav />
      <main id="main">
        <Section pad={80}>
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <div className="min-w-0 lg:order-2">
              <h1 className="t-h1">Call the customers who know your store.</h1>
              <p className="t-lead mt-5 max-w-[42ch] text-muted">{BRAND} gives each store a short list of its own customers, with what they bought and a reason to call.</p>
              <div className="mt-8 flex flex-wrap gap-3"><Button href="#contact">Book a demo</Button><Button href="/demo" kind="plain">Try the demo</Button></div>
            </div>
            <Shot src={SHOTS.sales} priority className="lg:order-1" alt="Sales: one week by day against last year, with brands, categories and stores below" sizes="(min-width: 1024px) 580px, 100vw" />
          </div>
        </Section>

        <Section pad={112} tone="fill">
          <h2 className="t-h2 max-w-[20ch]">Use the quiet hour on the right people</h2>
          <p className="t-lead mt-5 max-w-[56ch] text-muted">Your team remembers regulars. It cannot remember everyone who bought a cream in autumn and has not been seen since.</p>
          <ul className="mt-14 grid gap-10 md:grid-cols-3 md:gap-8">
            {GET.map((g) => <li key={g.t} className="min-w-0 border-t border-line pt-6"><h3 className="t-sub">{g.t}</h3><p className="t-body mt-3 text-muted">{g.d}</p></li>)}
          </ul>
        </Section>

        <Section pad={96}>
          <h2 className="t-h3">When a week goes wrong, ask why</h2>
          <Worked ask="These five stores fell the most last week. Tell me why, and give me one action for each." back={BACK} />
        </Section>

        <Section pad={64} tone="fill">
          <div className="grid gap-10 lg:grid-cols-[4fr_7fr]">
            <h2 className="t-h2 max-w-[9ch]">How a list reaches the counter</h2>
            <ol className="min-w-0 border-b border-line">
              {STEPS.map((s, i) => <li key={s.t} className="grid grid-cols-[2rem_1fr] border-t border-line py-6"><span aria-hidden="true" className="text-[17px] tabular-nums text-muted">{i + 1}</span><div className="min-w-0"><h3 className="t-sub">{s.t}</h3><p className="t-body mt-2 text-muted">{s.d}</p></div></li>)}
            </ol>
          </div>
        </Section>

        <Section pad={80}>
          <div className="mx-auto max-w-[760px]">
            <h2 className="t-h3">Fair questions from the shop floor</h2>
            <div className="mt-8"><Faq items={QA} /></div>
          </div>
        </Section>
        <Contact pad={96} title="See the list for one of your stores." />
      </main>
    </>
  );
}
