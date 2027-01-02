/* Screens of the demo tool for the site. Needs the site on http://localhost:3100 (or DEMO_URL) and Python with Pillow.
   Run: node tools/demo/shots.mjs */
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');

const URL_ = process.env.DEMO_URL || 'http://localhost:3100/demo-tool/index.html', only = process.argv.slice(2);
const OUT = fileURLToPath(new URL('../../public/img/shots/', import.meta.url)), TMP = mkdtempSync(join(tmpdir(), 'shots-')); mkdirSync(OUT, { recursive: true });
const press = (p, root, name) => p.locator(`${root} button:text-is("${name}")`).first().click();
/* name: [page, window, what to do first, what the picture starts at, space above it, its width (cards only)] */
const SHOTS = {
  'contact-lists': ['customers-lists', [1440, 900], async (p) => { await press(p, '#v-customers-lists', 'Replenish'); await press(p, '#v-customers-lists', 'Second visit'); }],
  ask: ['ask', [1440, 900], async (p) => { await p.locator('#ask-host textarea').fill('Which customers bought face care in October and should be running out now? Build one list per store, best first, with the product to suggest.'); }],
  'control-room': ['company', [1440, 900]],
  rebuy: ['products-rebuy', [1440, 900]],
  marketing: ['marketing-ads', [1440, 900]],
  sales: ['sales', [1440, 900]],
  'card-crm': ['customers-lists', [1000, 900], async (p) => { await press(p, '#v-customers-lists', 'Replenish'); await press(p, '#v-customers-lists', 'Top 10%'); }, '#v-customers-lists .choose', 20],
  'card-stores': ['sales', [1000, 1200], async (p) => { await press(p, '#v-sales', 'Stores'); }, '#v-sales .scroll', 8],
  'card-office': ['company', [1040, 1200], null, '#co-desk', 20, 840],
};
const b = await chromium.launch();
try {
  for (const [name, [view, [width, height], act, start, pad = 0, wide = 800]] of Object.entries(SHOTS)) {
    if (only.length && !only.includes(name)) continue;
    const c = await b.newContext({ viewport: { width, height }, deviceScaleFactor: 2 * 800 / wide, reducedMotion: 'reduce' }), p = await c.newPage(), png = join(TMP, name + '.png');
    await p.goto(`${URL_}#${view}`); await p.waitForSelector(`#v-${view} ${view === 'ask' ? '#ask-host' : 'h1'}`); await p.waitForTimeout(700);
    if (act) await act(p);
    await p.evaluate(() => document.activeElement?.blur()); await p.mouse.move(0, 0); await p.waitForTimeout(300);
    const box = start && await p.locator(start).first().evaluate((e) => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + scrollY }; });
    await p.screenshot({ path: png, ...(box ? { fullPage: true, clip: { x: Math.max(0, Math.min(width - wide, Math.round(box.x - wide / 2))), y: Math.round(box.y - pad), width: wide, height: wide * .75 } } : {}) });
    execFileSync('python3', ['-I', '-c', 'import sys;from PIL import Image;Image.open(sys.argv[1]).convert("RGB").save(sys.argv[2],"WEBP",quality=82,method=6)', png, join(OUT, name + '.webp')]);
    await c.close();
  }
} finally { await b.close(); }
