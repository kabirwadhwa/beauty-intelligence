import Link from 'next/link';
import { BRAND } from '@/lib/brand';
import { AUDIENCES, COMPANY } from '@/lib/nav';

const COLS = [
  { t: 'Product', items: [{ href: '/product', label: 'Product' }, { href: '/demo', label: 'Demo' }, { href: '/#how-it-works', label: 'How it works' }] },
  { t: 'Who it’s for', items: AUDIENCES },
  { t: 'Company', items: COMPANY },
];

export function Footer() {
  return (
    <footer className="border-t border-line bg-ground py-12">
      <div className="wrap grid gap-10 md:grid-cols-[2fr_1fr_1fr_1fr]">
        <div className="min-w-0">
          <p translate="no" className="text-[19px] font-medium tracking-[-0.04em] text-ink">{BRAND}</p>
          <p className="t-small mt-2 max-w-[36ch] text-muted">Customer intelligence for beauty retailers.</p>
        </div>
        {COLS.map((c) => (
          <nav key={c.t} aria-label={c.t} className="min-w-0">
            <p className="t-small text-muted">{c.t}</p>
            <ul className="mt-2">{c.items.map((i) => <li key={i.href}><Link href={i.href} className="flex min-h-9 items-center text-[15px] tracking-[-0.02em] transition-colors duration-150 hover:text-accent">{i.label}</Link></li>)}</ul>
          </nav>
        ))}
      </div>
    </footer>
  );
}
