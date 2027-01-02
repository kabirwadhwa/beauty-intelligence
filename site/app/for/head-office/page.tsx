import type { Metadata } from 'next';
import { Rows, Worked } from '@/components/audience/parts';
import { Contact } from '@/components/contact-section';
import { Nav } from '@/components/nav';
import { Button, Faq, Section, Shot, TextLink } from '@/components/ui';
import { ASK, BRAND } from '@/lib/brand';
import { SHOTS } from '@/lib/shots';

export const metadata: Metadata = {
  title: 'For head office',
  description: 'Twelve departments on one page: what is happening, what can be done about it, and the decisions waiting for a person.',
};

const GET = [
  { t: 'The week is already read', d: 'Sales, stores, e-shop, offers, brands, institute, own brand and margin, each against the same week last year. Weeks that cannot be compared fairly are marked.' },
  { t: 'Decisions, not only figures', d: 'Each department ends in something to decide, with the amount it concerns. Take it, postpone it or close it. Nothing is applied without a person.' },
  { t: 'What is missing is shown', d: 'When stock or bookings are not connected, the page says so, and says what the gap stops you from seeing.' },
];
const BACK = [
  { t: 'PowerPoint', d: 'Slides with native charts and tables you can edit, each titled with its finding.' },
  { t: 'The basis', d: 'Period, VAT and gift cards stated once in the notes, so the room does not argue about the number.' },
  { t: 'A short summary', d: 'The answer in one sentence, up to four points on what drives it, and one thing to do.' },
];
const QA = [
  { q: 'Does it replace our reporting?', a: 'No. Your reporting stays the reference. Totals are reconciled with it, week by week and channel by channel, before anyone relies on them.' },
  { q: 'Can it get a figure wrong?', a: `Yes. ${ASK} computes each figure from the tills and checks totals, periods and ticket counts before it answers, but a surprising figure still deserves a second look. Your definitions are written down once and it follows them.` },
  { q: 'Does it change prices or ads?', a: 'No. It reads. Prices are changed in your price system and ads by your team or agency.' },
  { q: 'Is margin exact?', a: 'It is an estimate from the latest purchase cost. Supplier year-end bonuses are not in the till, so the true margin is usually different.' },
];

export default function Page() {
  return (
    <>
      <Nav />
      <main id="main">
        <Section pad={112}>
          <div className="grid items-center gap-12 lg:grid-cols-[1fr_1fr]">
            <div className="min-w-0">
              <h1 className="t-h1">Walk in knowing what moved.</h1>
              <p className="t-lead mt-5 max-w-[44ch] text-muted">{BRAND} puts twelve departments on one page: what is happening, what you can do, and what is waiting for you.</p>
              <div className="mt-8 flex flex-wrap gap-3"><Button href="/demo">Open the demo</Button><Button href="#contact" kind="plain">Book a demo</Button></div>
            </div>
            <Shot src={SHOTS.controlRoom} priority alt="Control room: sources, this week’s figures, what interrupts the week and the decisions waiting" sizes="(min-width: 1024px) 590px, 100vw" />
          </div>
        </Section>

        <Section pad={80} tone="fill">
          <h2 className="t-h3 max-w-[24ch]">One version of the week, for every department</h2>
          <p className="t-lead mt-4 max-w-[58ch] text-muted">Each team arrives with its own file and its own total. Here they all read from the same tickets.</p>
          <div className="mt-10"><Rows items={GET} /></div>
        </Section>

        <Section pad={96}>
          <div className="grid items-center gap-12 lg:grid-cols-[7fr_5fr]">
            <Shot src={SHOTS.marketing} alt="Marketing: what the CRM and the ad platform claim, beside Google Analytics" sizes="(min-width: 1024px) 680px, 100vw" />
            <div className="min-w-0">
              <h2 className="t-h3">Marketing claims, checked</h2>
              <p className="t-body mt-4 text-muted">Ad platforms and CRMs each count their own sales, and the same order can be counted twice. Their claims sit beside Google Analytics and the tills, so you see how far apart they are before the budget is agreed.</p>
              <TextLink href="/product">See the product</TextLink>
            </div>
          </div>
        </Section>

        <Section pad={64} tone="fill">
          <h2 className="t-h2 max-w-[16ch]">The deck you would have asked for</h2>
          <Worked ask="Prepare a supplier meeting. Four slides: this month against last year, best and worst products, our discount on their brands, three requests to make." back={BACK} />
        </Section>

        <Section pad={112}>
          <h2 className="t-h3">How the week runs</h2>
          <ol className="mt-10 grid gap-x-8 md:grid-cols-3">
            {[['New tills are loaded', 'Every page moves to the latest week, and gaps in the data are listed.'], ['You decide', 'Open decisions wait in one place, with what each one concerns.'], ['The next week answers', 'A decision marked as started can be checked against later tills.']].map(([t, d]) => (
              <li key={t} className="min-w-0 border-t border-line py-6"><h3 className="t-sub">{t}</h3><p className="t-body mt-2 text-muted">{d}</p></li>
            ))}
          </ol>
        </Section>

        <Section pad={80} tone="fill">
          <div className="grid gap-10 lg:grid-cols-[4fr_7fr]">
            <h2 className="t-h3 max-w-[12ch]">Before you trust a number</h2>
            <div className="min-w-0"><Faq items={QA} /></div>
          </div>
        </Section>
        <Contact pad={64} title="See your own week on one page." />
      </main>
    </>
  );
}
