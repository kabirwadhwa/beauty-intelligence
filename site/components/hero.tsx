import { BRAND } from '@/lib/brand';
import spray from '@/public/img/hero/spray.webp';
import { Nav } from './nav';
import { Button } from './ui';
import { Pic } from './pic';

export function Hero() {
  return (
    <div className="on-dark relative isolate flex min-h-[min(900px,100svh)] flex-col justify-center bg-ink text-center text-white">
      <Pic src={spray} alt="" sizes="(max-aspect-ratio: 3/2) 150svh, 100vw" quality={60} priority className="absolute inset-0 -z-20 h-full w-full object-cover object-[70%_50%]" />
      {/* One flat layer over the whole photo, strong enough for white text on its brightest area. */}
      <div aria-hidden="true" data-shade className="absolute inset-0 -z-10 bg-ink/60" />
      <Nav over />
      <div data-hero-copy className="wrap py-28">
        <h1 className="t-h1 mx-auto max-w-[14ch] text-white">Know which customer to contact next.</h1>
        <p className="t-lead mx-auto mt-5 max-w-[46ch] text-white">{BRAND} reads a beauty retailer’s tills and loyalty cards, ranks who is due back, and builds the contact list.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button href="/#contact" kind="onPhoto">Book a demo</Button>
          <Button href="/demo" kind="onDark">Try the demo</Button>
        </div>
      </div>
    </div>
  );
}
