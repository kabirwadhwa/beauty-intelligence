import type { ReactNode } from 'react';

/** A request as typed, and what comes back. */
export function Worked({ ask, back, dark = false }: { ask: string; back: { t: string; d: string }[]; dark?: boolean }) {
  const line = dark ? 'border-white/25' : 'border-line', soft = dark ? 'text-white' : 'text-muted', ink = dark ? 'text-white' : 'text-ink';
  return (
    <div className="mt-10 grid gap-10 lg:grid-cols-[5fr_7fr] lg:gap-16">
      <div className="min-w-0">
        <p className={`t-small ${soft}`}>The request</p>
        <blockquote className={`t-sub mt-3 ${ink}`}>“{ask}”</blockquote>
      </div>
      <div className="min-w-0">
        <p className={`t-small ${soft}`}>What comes back</p>
        <dl className={`mt-3 border-b ${line}`}>
          {back.map((b) => (
            <div key={b.t} className={`grid gap-1 border-t py-4 sm:grid-cols-[11rem_1fr] sm:gap-6 ${line}`}>
              <dt className={`min-w-0 text-[17px] tracking-[-0.03em] ${ink}`}>{b.t}</dt>
              <dd className={`t-body min-w-0 ${soft}`}>{b.d}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}

/** Plain rows: a heading on the left, text on the right. */
export function Rows({ items }: { items: { t: string; d: ReactNode }[] }) {
  return (
    <div className="border-b border-line">
      {items.map((i) => (
        <div key={i.t} className="grid gap-3 border-t border-line py-8 md:grid-cols-[5fr_7fr] md:gap-12">
          <h3 className="t-sub min-w-0">{i.t}</h3>
          <div className="t-body min-w-0 max-w-[62ch] text-muted">{i.d}</div>
        </div>
      ))}
    </div>
  );
}
