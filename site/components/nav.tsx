'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { BRAND } from '@/lib/brand';
import { AUDIENCES, COMPANY } from '@/lib/nav';

const PILL = 'rounded-pill px-[15px] py-[5px] text-[13px] tracking-[-0.01em] transition-colors duration-150';

function Menu({ id, label, items, open, setOpen, hover }: { id: string; label: string; items: { href: string; label: string }[]; open: string | null; setOpen: (v: string | null) => void; hover: string }) {
  const on = open === id;
  return (
    <div className="relative">
      <button type="button" aria-expanded={on} aria-controls={`menu-${id}`} onClick={() => setOpen(on ? null : id)} className={`${PILL} ${hover}`}>{label}</button>
      <ul id={`menu-${id}`} hidden={!on} className="absolute left-0 top-full mt-2 min-w-44 rounded-card border border-line bg-ground p-2 text-left text-body">
        {items.map((i) => <li key={i.href}><Link href={i.href} className="block rounded-inner px-3 py-2 text-[13px] transition-colors duration-150 hover:bg-fill hover:text-accent">{i.label}</Link></li>)}
      </ul>
    </div>
  );
}

/** `over` places the bar on the dark hero photo, in white. It scrolls away with the page and never changes shape. */
export function Nav({ over = false }: { over?: boolean }) {
  const [open, setOpen] = useState<string | null>(null);
  const path = usePathname();
  const ref = useRef<HTMLElement>(null);
  useEffect(() => setOpen(null), [path]);
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(null);
    const out = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(null);
    addEventListener('keydown', key); addEventListener('pointerdown', out);
    return () => { removeEventListener('keydown', key); removeEventListener('pointerdown', out); };
  }, [open]);
  const hover = over ? 'hover:bg-white hover:text-ink aria-expanded:bg-white aria-expanded:text-ink' : 'hover:bg-line aria-expanded:bg-line';
  const mobile = open === 'mobile';
  return (
    <header ref={ref} className={`${over ? 'on-dark absolute inset-x-0 top-0 z-20 text-white' : 'relative z-20 border-b border-line bg-ground text-ink'}`}>
      <div className="wrap flex h-16 items-center justify-between gap-4">
        <Link href="/" translate="no" className="text-[19px] font-medium tracking-[-0.04em]">{BRAND}</Link>
        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          <Link href="/product" className={`${PILL} ${hover}`}>Product</Link>
          <Menu id="who" label="Who it’s for" items={AUDIENCES} open={open} setOpen={setOpen} hover={hover} />
          <Link href="/demo" className={`${PILL} ${hover}`}>Demo</Link>
          <Menu id="co" label="Company" items={COMPANY} open={open} setOpen={setOpen} hover={hover} />
        </nav>
        <div className="flex items-center gap-2">
          <Link href="/#contact" className={`${PILL} whitespace-nowrap max-[359px]:hidden bg-accent text-white hover:bg-accent-press ${over ? 'border border-white' : ''}`}>Book a demo</Link>
          <button type="button" aria-expanded={mobile} aria-controls="menu-mobile" onClick={() => setOpen(mobile ? null : 'mobile')} className={`${PILL} min-h-11 md:hidden ${hover}`}>{mobile ? 'Close' : 'Menu'}</button>
        </div>
      </div>
      <nav id="menu-mobile" aria-label="Mobile" hidden={!mobile} className="border-y border-line bg-ground text-ink md:hidden">
        <ul className="wrap py-4">
          {[{ href: '/product', label: 'Product' }, { href: '/demo', label: 'Demo' }, ...AUDIENCES, ...COMPANY, { href: '/#contact', label: 'Book a demo' }].map((i) => <li key={i.href}><Link href={i.href} onClick={() => setOpen(null)} className="flex min-h-11 items-center text-[17px] tracking-[-0.02em]">{i.label}</Link></li>)}
        </ul>
      </nav>
    </header>
  );
}
