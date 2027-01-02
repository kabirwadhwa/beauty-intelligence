import Link from 'next/link';
import { Contact } from '@/components/contact-section';
import { DemoFrame } from '@/components/demo-frame';
import { Hero } from '@/components/hero';
import { Faq, Section, Shot, TextLink } from '@/components/ui';
import { ASK, BRAND } from '@/lib/brand';
import { SHOTS } from '@/lib/shots';
import { Pic } from '@/components/pic';

const STEPS = [
  { t: 'Read', d: 'Till extracts and the loyalty file go in as they are. Files are enough to start.' },
  { t: 'Rank', d: 'Every customer with a reason to hear from you gets one: a second visit, a product running out, a win-back or a seasonal return. The most likely to buy come first.' },
  { t: 'Act and check', d: 'You take the list as a file for the CRM or for each store. One customer in ten is held back, so you can compare.' },
];
const ASKS = ['Why did five stores fall the most last week?', 'Which offers cost us the most margin?', 'Who is due to buy their skincare again?', 'Build the weekly review in PowerPoint.', 'Who came once and never came back?', 'Prepare a supplier meeting, four slides.'];
const WHO = [
  { href: '/for/crm-teams', t: 'CRM teams', d: 'A ranked list with the reason beside each name, ready to load.', img: SHOTS.cardCrm, alt: 'Contact lists, filtered by reason and segment' },
  { href: '/for/store-teams', t: 'Store teams', d: 'The customers each store should call, best first, one tab per store.', img: SHOTS.cardStores, alt: 'Stores ranked by change in sales against last year' },
  { href: '/for/head-office', t: 'Head office', d: 'Twelve departments on one page, with the decisions waiting.', img: SHOTS.cardOffice, alt: 'Decisions waiting in the control room' },
];
const COMPARE = [
  ['Who do we contact?', 'One broad email to the base', 'A ranked list, with a reason per customer'],
  ['Did the list work?', 'The CRM counts its own sales', 'A held-back group, compared at the till'],
  ['Did the ads sell?', 'The ad platform counts its own sales', 'Its claim beside Google Analytics and the tills'],
  ['Who makes the weekly slides?', 'Someone, by hand', `${ASK}, from the tills, in your format`],
];
const QA = [
  { q: 'What do you need to start?', a: 'Two files: your till extract, and a customer file with the loyalty card number. CRM, Google Analytics and Meta Ads can follow.' },
  { q: `Does ${BRAND} send the messages?`, a: 'No. It builds the file. Your team checks consent, loads it in the CRM and sends.' },
  { q: 'How do we know a list worked?', a: 'One customer in ten is held back and not contacted. Later till data shows what each group bought. The comparison is built and has not run on a live campaign yet.' },
  { q: 'Which AI answers the questions?', a: <>{ASK} runs on Claude, made by Anthropic. Our <Link href="/security" className="text-accent underline underline-offset-4">security page</Link> says what it can read.</> },
  { q: 'Is it only for beauty?', a: 'Yes. Rebuy timing, gift sets, treatments and own brand are part of how it reads a retailer.' },
];

export default function Home() {
  return (
    <>
      <main id="main">
        <Hero />

        <Section pad={48}>
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <p className="t-small shrink-0 text-muted">Reads from</p>
            <ul className="flex min-w-0 flex-wrap gap-x-10 gap-y-2 text-[17px] tracking-[-0.03em] text-ink">{['Till extracts', 'Loyalty cards', 'Insider', 'Google Analytics', 'Meta Ads'].map((s) => <li key={s}>{s}</li>)}</ul>
          </div>
        </Section>

        <Section pad={96} className="text-center">
          <h2 className="t-h2 reveal mx-auto max-w-[18ch]">The till knows who stopped buying. Nobody is told.</h2>
          <p className="t-lead mx-auto mt-5 max-w-[52ch] text-muted">Sales sit in one tool, loyalty cards in another, ads in a third. Nobody has the morning it takes to join them up, so everyone gets the same email.</p>
        </Section>

        <Section pad={112} tone="fill" id="how-it-works">
          <p className="t-eyebrow">How it works</p>
          <h2 className="t-h2 mt-4 max-w-[16ch]">From till ticket to contact list</h2>
          <div className="mt-14 grid gap-12 lg:grid-cols-[5fr_7fr]">
            <ol className="min-w-0">
              {STEPS.map((s, i) => (
                <li key={s.t} className="grid grid-cols-[2rem_1fr] border-t border-line py-6 last:border-b">
                  <span aria-hidden="true" className="text-[17px] tabular-nums text-muted">{i + 1}</span>
                  <div className="min-w-0"><h3 className="t-sub">{s.t}</h3><p className="t-body mt-2 text-muted">{s.d}</p></div>
                </li>
              ))}
            </ol>
            <Shot src={SHOTS.contactLists} alt="Contact lists: customers to contact by reason, segment and brand, with the group held back" sizes="(min-width: 1024px) 680px, 100vw" />
          </div>
        </Section>

        <Section pad={80}>
          <div className="grid items-end gap-6 lg:grid-cols-2">
            <h2 className="t-h2 max-w-[14ch]">{ASK} for the rest.</h2>
            <p className="t-lead min-w-0 max-w-[46ch] text-muted">Write a request as you would to a colleague. You get a chart, a table, a PowerPoint, an Excel or a list, built from every ticket.</p>
          </div>
          <ul className="mt-12 grid border-t border-line md:grid-cols-2 md:gap-x-12">
            {ASKS.map((q) => <li key={q} className="t-sub min-w-0 border-b border-line py-6 text-ink">{q}</li>)}
          </ul>
          <div className="mt-4"><TextLink href="/product#ask">See what comes back</TextLink></div>
        </Section>

        <Section pad={64} tone="fill">
          <h2 className="t-h2 text-center">Built for three teams</h2>
          <ul className="mt-12 grid gap-6 md:grid-cols-3">
            {WHO.map((w) => (
              <li key={w.href} className="min-w-0">
                <Link href={w.href} className="group block">
                  <span className="block overflow-hidden rounded-card border border-line bg-ground"><Pic src={w.img} alt={w.alt} sizes="(min-width: 768px) 390px, 100vw" quality={75} className="h-auto w-full" /></span>
                  <h3 className="t-sub mt-5 transition-colors duration-200 group-hover:text-accent">{w.t}</h3>
                  <p className="t-body mt-2 text-muted">{w.d}</p>
                </Link>
              </li>
            ))}
          </ul>
          <p className="t-small mt-6 text-muted">Demo data. The retailer and the brands are made up.</p>
        </Section>

        <Section pad={96}>
          <p className="t-eyebrow">Why {BRAND}</p>
          <h2 className="t-h2 mt-4 max-w-[18ch]">Four questions a retailer asks every week</h2>
          <table className="mt-12 w-full border-collapse text-left">
            <thead className="max-md:sr-only"><tr className="t-small text-muted"><th scope="col" className="w-[28%] pb-3 font-normal">Question</th><th scope="col" className="w-[32%] pb-3 font-normal">The usual way</th><th scope="col" className="pb-3 font-normal">With <span translate="no">{BRAND}</span></th></tr></thead>
            <tbody>
              {COMPARE.map(([q, a, b]) => (
                <tr key={q} className="border-t border-line align-top max-md:block max-md:py-5">
                  <th scope="row" className="py-5 pr-6 text-[17px] font-normal tracking-[-0.03em] text-ink max-md:block max-md:p-0">{q}</th>
                  <td className="t-body py-5 pr-6 text-muted max-md:block max-md:p-0 max-md:pt-2"><span className="md:hidden">Usually: </span>{a}</td>
                  <td className="t-body py-5 text-ink max-md:block max-md:p-0 max-md:pt-1"><span className="md:hidden">With {BRAND}: </span>{b}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>

        <Section pad={112} tone="ink" id="demo">
          <h2 className="t-h2 text-white">Twelve departments on one page</h2>
          <p className="t-lead mt-5 max-w-[52ch] text-white">This is the tool itself, not a film of it. Open it, press anything, change the week.</p>
          <div className="mt-12"><DemoFrame><Pic src={SHOTS.controlRoom} alt="The control room: what is happening in each of twelve departments and the decisions waiting" sizes="(min-width: 1248px) 1200px, 100vw" quality={75} className="h-auto w-full" /></DemoFrame></div>
        </Section>

        <Section pad={80}>
          <div className="grid gap-10 lg:grid-cols-[4fr_7fr]">
            <h2 className="t-h3 max-w-[12ch]">Questions before a first call</h2>
            <div className="min-w-0"><Faq items={QA} /></div>
          </div>
        </Section>

        <Contact pad={64} />
      </main>
    </>
  );
}
