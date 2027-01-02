import type { Metadata } from 'next';
import { Contact } from '@/components/contact-section';
import { DemoFrame } from '@/components/demo-frame';
import { Nav } from '@/components/nav';
import { Section } from '@/components/ui';
import { ASK } from '@/lib/brand';

export const metadata: Metadata = {
  title: 'Demo',
  description: 'The tool itself, running on a made-up beauty retailer. Open it and press anything.',
};

const TRY = [
  { t: 'Build a contact list', d: 'Open Customers, then Contact lists. Choose one reason and watch the counts change.' },
  { t: 'Open a department', d: 'In the Control room, press Stores or Offers and prices to see what is happening and what can be done.' },
  { t: 'Change the week', d: 'In Sales, step back a week and compare it with last year or the week before.' },
];

export default function Demo() {
  return (
    <>
      <Nav />
      <main id="main">
        <Section pad={64} tone="ink">
          <h1 className="t-h1 max-w-[14ch] text-white">Press anything. It is the real tool.</h1>
          <p className="t-lead mt-5 max-w-[54ch] text-white">The tool’s own screens, on a retailer we made up. {ASK} needs a live connection, so here it only shows what you can request.</p>
          <div className="mt-12"><DemoFrame start /></div>
        </Section>
        <Section pad={96}>
          <h2 className="t-h2">Three things to try</h2>
          <ul className="mt-12 grid gap-10 md:grid-cols-3">{TRY.map((i) => <li key={i.t} className="min-w-0 border-t border-line pt-6"><h3 className="t-sub">{i.t}</h3><p className="t-body mt-2 max-w-[44ch] text-muted">{i.d}</p></li>)}</ul>
        </Section>
        <Contact pad={80} />
      </main>
    </>
  );
}
