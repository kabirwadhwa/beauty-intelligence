'use client';
import { useState } from 'react';
import { buttonClass } from './ui-classes';

/** Built, not connected. Nothing leaves the browser until a destination is chosen. */
export function ContactForm() {
  const [done, setDone] = useState(false);
  return (
    <form onSubmit={(e) => { e.preventDefault(); setDone(true); }} className="mx-auto mt-8 max-w-[520px]">
      <label htmlFor="email" className="t-small block text-left text-muted">Work email</label>
      <div className="mt-2 flex flex-col gap-3 sm:flex-row">
        <input id="email" name="email" type="email" required autoComplete="email" onChange={() => setDone(false)} className="min-h-11 min-w-0 flex-1 rounded-pill border border-muted bg-ground px-5 text-[16px] text-ink" />
        <button type="submit" className={buttonClass}>Book a demo</button>
      </div>
      <p role="status" className="t-small mt-4 min-h-5 text-muted">{done ? 'This form is not connected yet, so nothing was sent.' : ''}</p>
    </form>
  );
}
