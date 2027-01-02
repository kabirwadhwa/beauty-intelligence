import { Hero, type HeroVariant } from '@/components/hero';

export const metadata = { title: 'Hero options' };
const OPTIONS: { v: HeroVariant; t: string }[] = [
  { v: 'spray', t: 'Option A. Perfume spray, side light. Used on the home page now.' },
  { v: 'bottle', t: 'Option B. Plain bottle, striped light.' },
  { v: 'wrist', t: 'Option C. Fragrance on the wrist.' },
  { v: 'product', t: 'Option D. Product shot, no photo.' },
];
/** Internal page for choosing. Delete it once the hero is picked. */
export default function Page() {
  return <main id="main">{OPTIONS.map((o, i) => <div key={o.v}><p className="wrap py-6 text-[17px] text-ink">{o.t}</p><Hero variant={o.v} priority={i === 0} /></div>)}</main>;
}
