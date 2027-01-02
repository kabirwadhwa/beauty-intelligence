import type { Metadata } from 'next';
import { Contact } from '@/components/contact-section';
import { Nav } from '@/components/nav';
import { Section } from '@/components/ui';
import { BRAND } from '@/lib/brand';

export const metadata: Metadata = { title: 'Brand', description: 'Wordmark, colours and type.' };

const COLOURS = [
  ['Ink', '#0a0a0a', 'bg-ink', 'Headings and dark sections'],
  ['Accent', '#0022cc', 'bg-accent', 'Primary button, links and focus rings'],
  ['Muted', '#666666', 'bg-muted', 'Secondary text'],
  ['Line', '#e5e5e5', 'bg-line', 'Hairlines'],
  ['Section fill', '#fafaf9', 'bg-fill', 'Every other section'],
  ['Ground', '#ffffff', 'bg-ground', 'The page'],
];
const TYPE = [
  ['t-h1', 'Headline', 'Weight 400, tracking −0.065em'],
  ['t-h2', 'Section heading', 'Weight 400, tracking −0.050em'],
  ['t-lead', 'Lead paragraph', 'Weight 400, tracking −0.015em'],
  ['t-body', 'Body text', 'Weight 400, tracking −0.020em'],
  ['t-eyebrow', 'Eyebrow', 'Weight 500, tracking +0.080em, uppercase'],
];

export default function Brand() {
  return (
    <>
      <Nav />
      <main id="main">
        <Section pad={96}>
          <h1 className="t-h1">Brand</h1>
          <p className="t-lead mt-5 max-w-[52ch] text-muted">The name is not final. Treat the wordmark below as provisional and do not print it.</p>
        </Section>

        <Section pad={64} tone="fill">
          <h2 className="t-h3">Wordmark</h2>
          <div className="mt-10 grid gap-6 md:grid-cols-2">
            <div className="flex min-h-56 min-w-0 items-center justify-center rounded-card border border-line bg-ground p-8"><p translate="no" className="min-w-0 text-[clamp(1.75rem,4vw,3rem)] font-medium tracking-[-0.04em] text-ink">{BRAND}</p></div>
            <div className="flex min-h-56 min-w-0 items-center justify-center rounded-card bg-ink p-8"><p translate="no" className="min-w-0 text-[clamp(1.75rem,4vw,3rem)] font-medium tracking-[-0.04em] text-white">{BRAND}</p></div>
          </div>
          <p className="t-body mt-6 max-w-[60ch] text-muted">Set in Instrument Sans at weight 500. Ink on white, or white on ink. Keep a clear space of one capital letter on every side. No outline, no tint, no effect.</p>
        </Section>

        <Section pad={80}>
          <div className="grid gap-10 lg:grid-cols-[4fr_8fr]">
            <h2 className="t-h3">Colour</h2>
            <ul className="min-w-0 border-t border-line">{COLOURS.map(([n, hex, bg, use]) => (
              <li key={n} className="grid grid-cols-[3.5rem_1fr_auto] items-center gap-x-5 border-b border-line py-4 md:grid-cols-[5rem_8rem_1fr_auto]">
                <span aria-hidden="true" className={`h-12 rounded-inner border border-line ${bg}`} />
                <span className="min-w-0 text-[17px] tracking-[-0.03em] text-ink">{n}</span>
                <span className="t-body min-w-0 text-muted max-md:order-last max-md:col-span-2 max-md:col-start-2">{use}</span>
                <span translate="no" className="t-body tabular-nums">{hex}</span>
              </li>
            ))}</ul>
          </div>
        </Section>

        <Section pad={112} tone="fill">
          <h2 className="t-h3">Type</h2>
          <ul className="mt-10">{TYPE.map(([c, t, d]) => (
            <li key={c} className="border-t border-line py-6"><p className={`${c} min-w-0 ${c === 't-eyebrow' ? '' : 'text-ink'}`}>{t}</p><p className="t-small mt-3 text-muted">{d}</p></li>
          ))}</ul>
          <p className="t-body mt-2 max-w-[60ch] text-muted">One family, Instrument Sans. Tracking tightens as the size grows and opens for the eyebrow.</p>
        </Section>

        <Contact pad={80} title="See the tool, not the logo." />
      </main>
    </>
  );
}
