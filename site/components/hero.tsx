import type { StaticImageData } from 'next/image';
import { BRAND } from '@/lib/brand';
import { SHOTS } from '@/lib/shots';
import bottle from '@/public/img/hero/bottle.webp';
import spray from '@/public/img/hero/spray.webp';
import wrist from '@/public/img/hero/wrist.webp';
import { Nav } from './nav';
import { Button } from './ui';
import { Pic } from './pic';

/** Change this one word to change the home page hero. Compare all four at /hero-options. */
export const HERO: HeroVariant = 'spray';
export type HeroVariant = 'spray' | 'bottle' | 'wrist' | 'product';

/* `shade` is one flat layer over the whole photo, strong enough for white text on its brightest area. */
const PHOTO: Record<Exclude<HeroVariant, 'product'>, { src: StaticImageData; shade: string; pos: string }> = {
  spray: { src: spray, shade: 'bg-ink/60', pos: 'object-[70%_50%]' },
  bottle: { src: bottle, shade: 'bg-ink/65', pos: 'object-center' },
  wrist: { src: wrist, shade: 'bg-ink/55', pos: 'object-center' },
};

function Copy() {
  return (
    <>
      <h1 className="t-h1 mx-auto max-w-[14ch] text-white">Know which customer to contact next.</h1>
      <p className="t-lead mx-auto mt-5 max-w-[46ch] text-white">{BRAND} reads a beauty retailer’s tills and loyalty cards, ranks who is due back, and builds the contact list.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button href="/#contact" kind="onPhoto">Book a demo</Button>
        <Button href="/demo" kind="onDark">Try the demo</Button>
      </div>
    </>
  );
}

export function Hero({ variant = HERO, priority = true }: { variant?: HeroVariant; priority?: boolean }) {
  if (variant === 'product') {
    return (
      <div className="on-dark relative overflow-hidden bg-ink text-center text-white">
        <Nav over />
        <div className="wrap pt-36 md:pt-40"><Copy />
          <div className="mt-16 h-[clamp(200px,38vw,460px)] overflow-hidden rounded-t-card border border-b-0 border-white/20">
            <Pic src={SHOTS.contactLists} alt="Contact lists in the tool: customers to contact, ranked, with one in ten held back" sizes="(min-width: 1248px) 1200px, 100vw" quality={75} priority={priority} className="h-auto w-full" />
          </div>
          <p className="t-small py-4 text-white">Demo data. The retailer and the brands are made up.</p>
        </div>
      </div>
    );
  }
  const p = PHOTO[variant];
  return (
    <div className="on-dark relative isolate flex min-h-[min(900px,100svh)] flex-col justify-center bg-ink text-center text-white">
      <Pic src={p.src} alt="" sizes="100vw" quality={60} priority={priority} className={`absolute inset-0 -z-20 h-full w-full object-cover ${p.pos}`} />
      <div aria-hidden="true" data-shade className={`absolute inset-0 -z-10 ${p.shade}`} />
      <Nav over />
      <div data-hero-copy className="wrap py-28"><Copy /></div>
    </div>
  );
}
