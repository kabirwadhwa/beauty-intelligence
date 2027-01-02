'use client';
import { useState, type ReactNode } from 'react';
import { buttonClass } from './ui-classes';

/** The real tool on made-up data. It loads only when asked, so the page stays light. `children` is the picture shown before. On a phone it opens full screen. */
export function DemoFrame({ view = 'company', start = false, children }: { view?: string; start?: boolean; children?: ReactNode }) {
  const [on, setOn] = useState(start);
  const src = `/demo-tool/index.html#${view}`;
  return (
    <div>
      <div className="relative overflow-hidden rounded-card border border-line bg-ground">
        {on
          ? <iframe src={src} title="The tool, running on a made-up retailer" className="block h-[min(820px,85svh)] w-full" />
          : children}
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
        <p className="t-small min-w-0">Demo data. The retailer, the stores and the brands are made up.</p>
        <div className="flex flex-wrap gap-3">
          {!on && <button type="button" onClick={() => setOn(true)} className={`${buttonClass} hidden border border-white md:inline-flex`}>Start the demo here</button>}
          <a href={src} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center rounded-pill border border-current px-5 text-[15px] tracking-[-0.02em] transition-colors duration-200 hover:bg-line hover:text-ink">Open full screen</a>
        </div>
      </div>
    </div>
  );
}
