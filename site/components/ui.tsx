import type { StaticImageData } from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Pic } from './pic';

/* Section padding comes from this list and nowhere else. Two neighbours never use the same value. */
const PAD = { 48: 'py-12', 64: 'py-16', 80: 'py-20', 96: 'py-24', 112: 'py-28' } as const;
const TONE = { ground: 'bg-ground', fill: 'bg-fill', ink: 'bg-ink text-white on-dark' } as const;

export function Section({ pad, tone = 'ground', id, children, className = '' }: { pad: keyof typeof PAD; tone?: keyof typeof TONE; id?: string; children: ReactNode; className?: string }) {
  return <section id={id} data-pad={pad} className={`${PAD[pad]} ${TONE[tone]} ${className}`}><div className="wrap">{children}</div></section>;
}

const BTN = 'inline-flex min-h-11 items-center justify-center rounded-pill px-5 text-[15px] tracking-[-0.02em] transition-colors duration-200';
const KIND = {
  primary: 'bg-accent text-white hover:bg-accent-press',
  onPhoto: 'bg-accent text-white border border-white hover:bg-accent-press',
  plain: 'border border-line text-ink hover:bg-line',
  onDark: 'border border-white/60 text-white hover:bg-white hover:text-ink',
} as const;
export function Button({ href, kind = 'primary', children }: { href: string; kind?: keyof typeof KIND; children: ReactNode }) {
  return <Link href={href} className={`${BTN} ${KIND[kind]}`}>{children}</Link>;
}

export function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return <Link href={href} className="inline-flex min-h-11 items-center text-[15px] tracking-[-0.02em] text-accent underline decoration-transparent underline-offset-4 transition-colors duration-200 hover:decoration-accent">{children}</Link>;
}

/** A real screen of the tool, running on the made-up retailer. The label is always shown. */
export function Shot({ src, alt, sizes, priority, label = true, className = '' }: { src: StaticImageData; alt: string; sizes: string; priority?: boolean; label?: boolean; className?: string }) {
  return (
    <figure className={`min-w-0 ${className}`}>
      <div className="overflow-hidden rounded-card border border-line bg-ground">
        <Pic src={src} alt={alt} sizes={sizes} quality={75} priority={priority} className="h-auto w-full" />
      </div>
      {label && <figcaption className="t-small mt-3 text-muted">Demo data. The retailer and the brands are made up.</figcaption>}
    </figure>
  );
}

export function Faq({ items }: { items: { q: string; a: ReactNode }[] }) {
  return (
    <div className="border-t border-line">
      {items.map((i) => (
        <details key={i.q} className="group border-b border-line">
          <summary className="flex min-h-14 items-center justify-between gap-6 py-4 text-ink transition-colors duration-200 hover:text-accent">
            <span className="min-w-0 text-[17px] tracking-[-0.02em]">{i.q}</span>
            <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" className="shrink-0" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M1 7h12" /><path d="M7 1v12" className="group-open:opacity-0" /></svg>
          </summary>
          <div className="t-body max-w-[64ch] pb-6 text-muted">{i.a}</div>
        </details>
      ))}
    </div>
  );
}
