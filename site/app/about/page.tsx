import type { Metadata } from 'next';
import { Contact } from '@/components/contact-section';
import { Nav } from '@/components/nav';
import { Section, TextLink } from '@/components/ui';
import { BRAND } from '@/lib/brand';

export const metadata: Metadata = {
  title: 'About',
  description: 'Customer intelligence built only for beauty retail, from the tills and loyalty cards a retailer already has.',
};

export default function Page() {
  return (
    <>
      <Nav />
      <main id="main">
        <Section pad={112}>
          <h1 className="t-h1 max-w-[17ch]">Help beauty retailers notice the customers they are losing.</h1>
        </Section>
        <Section pad={80} tone="fill">
          <div className="grid gap-8 lg:grid-cols-[4fr_7fr]">
            <h2 className="t-h3">What it is for</h2>
            <div className="min-w-0 max-w-[58ch]">
              <p className="t-lead">{BRAND} reads the tills and loyalty cards a retailer already has. It works out who is due back and why, and builds the list a CRM or store team can use the same day.</p>
              <p className="t-body mt-5 text-muted">It is made for beauty and nothing else. A cream runs out, a fragrance is a gift, a first visit in December is often a present for someone else. A general tool treats those as the same sale.</p>
              <div className="mt-3"><TextLink href="/product">See the product</TextLink></div>
            </div>
          </div>
        </Section>
        {/* DRAFT for the founder to rewrite in their own words. It states no biography on purpose. */}
        <Section pad={96}>
          <figure className="mx-auto max-w-[760px]">
            <h2 className="t-small text-muted">A note from the founder</h2>
            <blockquote className="t-sub mt-5 text-ink" style={{ textWrap: 'pretty', lineHeight: 1.4 }}>I built this because the till already knows who stopped coming. Every ticket says what someone bought, when it will run out and how long they have been away, and then it sits in an extract that nobody has time to open. I wanted that knowledge to reach the person who can act on it, as a short list with a reason beside each name. I also wanted it to be honest about what it cannot see, and to hold some customers back so that we find out whether contacting people worked.</blockquote>
            <figcaption className="t-body mt-6 text-muted">The founder</figcaption>
          </figure>
        </Section>
        <Contact pad={64} />
      </main>
    </>
  );
}
