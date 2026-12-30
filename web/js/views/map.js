/* Company map: the whole beauty business on one page, and which parts our tools cover today. Content is in map/parts.js. */
import { h, eurS, n0, pct, pctS, fdateY } from '../core.js';
import { sales, audienceCube, products } from '../data.js';
import { page, choice } from '../ui.js';
import { svg, icon } from '../map/icons.js';
import * as M from '../map/parts.js';

const LINK = { yes: ['Feeds this tool', 'live'], alone: ['Works, not linked', 'opt'], no: ['Mostly to build', ''] };
const joined = (items) => items.some((p) => ['live', 'part'].includes(p[2]));
const all = [M.SOURCES, M.FOUNDATION, M.DECIDE, M.KNOWLEDGE, M.ENGINE, ...M.MODULES.map((m) => m.parts), M.UNDER, M.CHECKS, M.LOOP, M.RESULTS, M.PEOPLE, M.STOPS, ...M.STORES.map((s) => s.items), ...M.LINKS.map((s) => s.items)].flat();
const tab = (k, l) => h('span', { class: 's-' + k }, k ? h('i') : null, l, ' ', h('small', {}, n0(k ? all.filter((p) => p[2] === k).length : all.length)));
let P, poster, wires, card, term;

const open = (p) => {
  const [name, ic, state, text, link] = p, out = link && !link[1].startsWith('#');
  card.replaceChildren(h('div', {}, h('header', {}, icon(ic), h('h2', { id: 'map-card-t' }, name)), h('p', {}, h('span', { class: 'pill ' + M.STATE[state][1] }, M.STATE[state][0])), h('p', {}, text),
    h('div', { class: 'row' }, link ? h('a', { class: link[0].startsWith('Source') ? 'ghost' : 'btn', href: link[1], target: out ? '_blank' : null, rel: out ? 'noopener' : null, onclick: () => card.close() }, link[0]) : null, h('button', { type: 'button', class: 'ghost', onclick: () => card.close() }, 'Close'))));
  card.showModal();
};
const part = (p, cls = 'step') => h('button', { type: 'button', class: `${cls} s-${p[2]}`, 'aria-label': `${p[0]}: ${M.STATE[p[2]][0]}${cls === 'stop' ? ', goes to ' + p[5] : ''}`, onclick: () => open(p) }, h('i', {}, icon(p[1])), h('span', {}, p[0], cls === 'stop' && p[5] ? h('small', {}, p[5]) : null));
const row = (list, cls) => list.map((p) => part(p, cls));
const box = (cls, title, text, ...kids) => h('section', { class: 'mbox ' + cls, 'data-link': / off$/.test(cls) ? 'off' : 'on' }, title ? h('h3', {}, title) : null, text ? h('p', { class: 'muted' }, text) : null, ...kids);
const headed = (title, [first, ...rest]) => [h('div', { class: 'first' }, h('h3', {}, title), first), ...rest];
const flow = (list) => h('div', { class: 'steps flowing', role: 'group', 'aria-label': 'Steps in order' }, ...row(list));

export async function init() {
  P = page('map', 'Company map');
  card = h('dialog', { class: 'mcard', 'aria-labelledby': 'map-card-t', onclick: (e) => { if (e.target === card) card.close(); } }); addEventListener('hashchange', () => card.close());
  term = h('dl', {}); wires = svg('svg', { class: 'wires', 'aria-hidden': 'true' });
  poster = h('div', { class: 'poster' }, h('div', { class: 'poster-in' }, wires,
    h('div', { class: 'm-src' }, ...M.SOURCES.map((p) => { const b = part(p, 'tile'); if (M.WAITING.includes(p[0])) b.dataset.link = 'off'; return b; })),
    h('div', { class: 'm-mid' },
      h('div', { class: 'm-base' }, box('b1', 'Shared base', null, h('div', { class: 'steps' }, ...row(M.FOUNDATION))), box('b1 you off', 'You decide', null, h('div', { class: 'steps' }, ...row(M.DECIDE))), box('b1 dark', 'What it knows', null, h('div', { class: 'steps' }, ...row(M.KNOWLEDGE)))),
      h('section', { class: 'engine' }, h('h2', {}, 'Marionnaud beauty engine'), h('div', { class: 'steps' }, ...row(M.ENGINE))),
      h('div', { class: 'm-mods' }, ...M.MODULES.map((m) => h('section', { class: 'mbox mod', 'data-link': m.link === 'yes' ? 'on' : 'off' }, h('h3', {}, m.name), h('p', { class: 'muted' }, m.text), flow(m.parts), h('span', { class: 'pill ' + LINK[m.link][1] }, LINK[m.link][0])))),
      box('under', 'Runs underneath all of it', null, h('div', { class: 'steps' }, ...row(M.UNDER))),
      h('div', { class: 'm-pair' }, box('gate', 'Checks before anything goes out', 'Law and quality. A failed check stops the step.', h('div', { class: 'steps' }, ...row(M.CHECKS))), box('loop', 'The loop', 'Weekly today, by hand. Daily once files arrive by themselves.', flow(M.LOOP))),
      h('div', { class: 'm-pair' }, box('res', 'Where you read the results', null, h('div', { class: 'steps' }, ...row(M.RESULTS))), box('ppl', 'Who takes over', null, h('div', { class: 'steps' }, ...row(M.PEOPLE)))),
      h('div', { class: 'm-pair' }, h('section', { class: 'mbox term' }, h('h3', {}, 'Morning page'), term), box('stops', 'What stops the loop and calls a person', null, h('div', { class: 'stopgrid' }, ...row(M.STOPS, 'stop'))))),
    h('div', { class: 'm-side left' }, ...headed('What is stored', M.STORES.map((s) => box(/not linked/.test(s.text) ? 'st off' : 'st', s.name, s.text, s.items.length === 1 ? part(s.items[0], 'drum') : h('div', { class: 'rows' }, ...row(s.items, 'line')))))),
    h('div', { class: 'm-side right' }, ...headed('What it plugs into', M.LINKS.map((s) => box(joined(s.items) ? 'sv' : 'sv off', s.name, null, h('div', { class: 'rows' }, ...row(s.items, 'line'))))))));
  const show = (v) => { poster.dataset.only = v; };
  P.set({
    period: `Checked on ${fdateY(M.CHECKED)}`, ask: 'Look at what data you have today. Which missing link would help most: stock, purchase costs, competitor prices or product sheets? Rank them in one short table with the reason.',
    say: 'Everything a beauty retailer runs, from supplier to repeat customer. Press any part to see what it does and what is missing.',
    tools: [choice('Show', [['', tab('', 'Everything')], ...Object.entries(M.STATE).map(([k, [l]]) => [k, tab(k, l)])], '', show),
      h('p', { class: 'key mapkey' }, h('span', {}, h('b', { class: 'ln' }), 'connected today'), h('span', {}, h('b', { class: 'ln dash' }), 'planned'))],
    more: [poster, card],
    after: [h('section', { class: 'todo' }, h('h2', {}, 'What to connect first'), h('ol', {}, ...[
      ['Beauty Watch to Competitor prices', 'Both exist. Joined on the barcode, the price page stays fresh instead of showing one December read.', '#market', 'See the page'],
      ['Beauty PIM to Products', 'Both exist. Ingredients, claims and descriptions would reach this tool, and later the store adviser.', '#products', 'See the page'],
      ['A stock file and brand funding from Marionnaud', 'Stock cannot start without the first. The true margin needs the second.', '#data', 'See the sources']].map(([t, s, href, go]) => h('li', {}, h('div', {}, h('b', {}, t), h('span', {}, s)), h('i'), h('a', { class: 'ghost', href }, go)))))],
    how: [['What our tools do', 'Read in the code of Beauty Intelligence, Beauty PIM and Beauty Watch. “Works today” means the code is complete, sometimes with a file loaded by hand or an AI key. “Partly built” is incomplete, or waits for a key or data.'],
      ['Marionnaud’s systems', 'From public pages only, each linked on its part. Its till, payment and warehouse systems were not found in public sources, so they are not named.'],
      ...M.COMPANY.map(([t, s, url, name]) => [t, h('span', {}, s + ' ', h('a', { href: url, target: '_blank', rel: 'noopener' }, name))])],
  });
  new ResizeObserver(wire).observe(poster); wire(); morning(); addEventListener('sales:new', morning);
}

/* The morning page shows the real latest week, and says so where there is no data. */
async function morning() {
  const none = 'no data yet', rows = [];
  try {
    const S = await sales(), i = S.last, c = S.ly(i), [T, R] = S.pair(i, c ?? S.pw(i));
    rows.push(['week', `${S.label(i)} ${S.year(i)}`], ['net sales', eurS(T.net)], [c != null ? 'on last year' : 'on the week before', R ? pctS(pct(T.net, R.net)) : '—'], ['e-shop', eurS(T.eshop)]);
  } catch { rows.push(['net sales', 'not loaded']); }
  try { rows.push(['customers to contact', n0((await audienceCube()).filter((r) => r.r && r.t).reduce((a, r) => a + r.n, 0))]); } catch { rows.push(['customers to contact', 'not loaded']); }
  try { rows.push(['dearer than competitors', n0((await products()).list.filter((r) => r.s0 && r.n0 && r.p > Math.max(r.s0, r.n0) * 1.02).length)]); } catch { rows.push(['dearer than competitors', 'not loaded']); }
  rows.push(['margin', none], ['best sellers out of stock', none], ['care cases open', none]);
  term.replaceChildren(...rows.map(([k, v]) => h('div', { class: v === none ? 'off' : null }, h('dt', {}, k), h('dd', {}, v))));
}

/* Lines are drawn from where the boxes really are, so they hold at any width. Solid only where both ends are connected today. */
function wire() {
  const o = poster.getBoundingClientRect(); if (!o.width) return;
  const at = (e) => { const r = e.getBoundingClientRect(); return { l: r.left - o.left, r: r.right - o.left, t: r.top - o.top, b: r.bottom - o.top, x: (r.left + r.right) / 2 - o.left, y: (r.top + r.bottom) / 2 - o.top, off: e.dataset.link === 'off' || /s-(new|theirs)/.test(e.className) ? ' off' : '' }; };
  const many = (s) => [...poster.querySelectorAll(s)].map(at), one = (s) => at(poster.querySelector(s)), out = [], same = (list) => list.every((b) => Math.abs(b.t - list[0].t) < 12);
  const line = (d, cls = '', arrow = true) => out.push(svg('path', { d, class: cls, ...(arrow ? { 'marker-end': 'url(#map-a)' } : {}) }));
  const bar = (list, x, y) => { const xs = [x, ...list.map((b) => b.x)]; line(`M${Math.min(...xs)} ${y}H${Math.max(...xs)}`, '', false); };
  const down = (a, b, cls = '') => line(`M${b.x} ${a.b}V${b.t - 2}`, cls);
  // sources, shared base, engine
  const src = many('.m-src .tile'), base = many('.b1'), eng = one('.engine'), mods = many('.mod');
  if (same(src) && same(base)) {
    const y = (src[0].b + base[0].t) / 2, z = (base[0].b + eng.t) / 2; bar([...src, ...base], eng.x, y); src.forEach((b) => line(`M${b.x} ${b.b}V${y}`, b.off, false)); base.forEach((b) => line(`M${b.x} ${y}V${b.t - 2}`));
    bar(base, eng.x, z); base.forEach((b) => line(`M${b.x} ${b.b}V${z}`, b.off, false)); line(`M${eng.x} ${z}V${eng.t - 2}`);
  } else { down(one('.m-src'), base[0]); base.slice(1).forEach((b, i) => down(base[i], b)); down(base.at(-1), eng); }
  // engine to every module: one trunk down the middle gutter, one bar per row
  const rows = []; for (const m of mods) { const r = rows.at(-1); if (r && Math.abs(r[0].t - m.t) < 12) r.push(m); else rows.push([m]); }
  const under = one('.under');
  if (rows[0].length > 1) { let y = eng.b; for (const r of rows) { const z = r[0].t - 14; line(`M${eng.x} ${y}V${z}`, '', false); bar(r, eng.x, z); r.forEach((b) => line(`M${b.x} ${z}V${b.t - 2}`, b.off)); y = z; } line(`M${eng.x} ${y}V${under.t - 2}`, 'off'); }
  else [eng, ...mods, under].slice(1).forEach((b, i) => down([eng, ...mods][i], b, b.off));
  // checks, loop, results, people
  const [gate, loop, res, ppl, term, stops] = ['.gate', '.loop', '.res', '.ppl', '.term', '.stops'].map(one);
  down(under, gate, 'off');
  if (same([gate, loop])) { line(`M${gate.r} ${gate.y}H${loop.l - 2}`, 'off'); const y = (loop.b + res.t) / 2; line(`M${loop.x} ${loop.b}V${y}`, '', false); bar([res, ppl], loop.x, y); [res, ppl].forEach((b) => line(`M${b.x} ${y}V${b.t - 2}`)); down(res, term); line(`M${stops.x} ${stops.t}V${ppl.b + 2}`, 'off'); }
  else { down(gate, loop, 'off'); down(loop, res); down(res, ppl); down(ppl, term); }
  // steps inside a box
  for (const f of poster.querySelectorAll('.flowing')) {
    const L = [...f.children].map((e) => ({ ...at(e.querySelector('i')), end: at(e.querySelector('span')).b, off: at(e).off }));
    L.slice(1).forEach((b, i) => { const a = L[i], cls = 'thin' + (a.off || b.off); if (Math.abs(a.t - b.t) < 12) line(`M${a.r + 2} ${a.y}H${b.l - 3}`, cls); else { const y = b.t - 9; line(`M${a.x} ${a.end + 2}V${y}H${b.x}V${b.t - 2}`, cls); } });
    if (f.closest('.loop')) { const a = L[5], b = L[2], x = a.r + 16; line(`M${a.r + 2} ${a.y}H${x}V${b.y}H${b.r + 3}`, 'thin off'); }   // what was measured changes who is ranked first
  }
  // side columns, when they stand beside the engine
  const left = many('.left .mbox'), right = many('.right .mbox'), mid = one('.m-mid');
  if (left[0].r < mid.l && right[0].l > mid.r) {
    const side = (list, x, near, to, cls) => { const ys = [eng.y, ...list.map((b) => b.y)]; line(`M${x} ${Math.min(...ys)}V${Math.max(...ys)}`, cls, false); list.forEach((b) => b.log ? line(`M${x} ${b.y}H${near(b) + 3}`, cls) : line(`M${near(b)} ${b.y}H${x}`, cls + b.off, false)); line(`M${x} ${eng.y}H${to}`, cls); };
    left.at(-1).log = true;   // the log is written by the engine, not read by it
    side(left, (Math.max(...left.map((b) => b.r)) + mid.l) / 2, (b) => b.r, eng.l - 3, 'store'); side(right, (Math.min(...right.map((b) => b.l)) + mid.r) / 2, (b) => b.l, eng.r + 3, 'plug');
  }
  wires.setAttribute('viewBox', `0 0 ${o.width} ${o.height}`);
  wires.replaceChildren(svg('defs', {}, svg('marker', { id: 'map-a', viewBox: '0 0 8 8', refX: 7, refY: 4, markerWidth: 7, markerHeight: 7, orient: 'auto', markerUnits: 'userSpaceOnUse' }, svg('path', { d: 'M0 0 8 4 0 8z', class: 'tipa' }))), ...out);
}
