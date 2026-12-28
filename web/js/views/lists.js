/* Contact lists: pick from the engine's recommendations, see what the group is worth, and have the file built. */
import { $$, h, bars, eurS, n0, nf, share, brandName, axeName, SEGNAME, ACTION, BAND, cap, whenReady, fdate, fdateY } from '../core.js';
import { audienceCube, storeCube, overview } from '../data.js';
import { page, grid, pair, chart, select, twice } from '../ui.js';
import { askKor } from './kor.js';
import { TABS } from './people.js';

const F = { a: new Set(), s: new Set(), c: new Set(), q: new Set(), b: '', x: '' }, CH = { store: 'Store', 'e-shop': 'E-shop' };
let P, T, R, cube, stores, ov, ready, stop, last;
addEventListener('audience:pick', async (e) => { await init(); clear(); const d = e.detail; for (const [set, v] of [[F.a, d.actions], [F.s, d.segments], [F.c, d.channels]]) for (const x of v || []) set.add(x); F.b = d.brand || ''; draw(); });
const clear = () => { for (const s of [F.a, F.s, F.c, F.q]) s.clear(); F.b = F.x = ''; };
const group = (label, set, items) => h('fieldset', {}, h('legend', {}, label), h('div', { class: 'chips' }, ...items.map(([v, l]) => h('button', { type: 'button', 'aria-pressed': String(set.has(v)), 'data-k': label + v, onclick: () => { set.has(v) ? set.delete(v) : set.add(v); draw(label + v); } }, l))));

export const init = () => ready || (ready = (async () => {
  [cube, stores, ov] = await Promise.all([audienceCube(), storeCube(), overview()]); P = page('customers-lists', 'Customers', TABS);
  T = grid(P.table, { title: 'Stores with the most to gain', sort: 'e', search: 'Search a store', one: 'store', many: 'stores', show: 10, file: 'contact_list_by_store.csv', cols: [{ k: 'st', l: 'Store', f: (r) => 'Store ' + r.st }, { k: 'n', l: 'To contact', n: 1, f: (r) => n0(r.n) }, { k: 'e', l: 'Expected sales, 30 days', n: 1, f: (r) => eurS(r.e), raw: (r) => Math.round(r.e) }], text: (r) => 'store ' + r.st });
  R = h('div'); P.set({ after: [R] }); draw(); whenReady(listen);
})().catch((e) => { ready = null; throw e; }));

/** Counts for a set of filters. */
export function count(rows, f) {
  const has = (set, v) => !set.size || set.has(v), o = { n: 0, hold: 0, out: 0, e: 0, seg: {}, br: {} };
  for (const r of rows) {
    if (!has(f.a, r.a) || !has(f.s, r.s) || !has(f.c, r.c) || !has(f.q, r.q) || (f.b && r.b !== f.b) || (f.x && r.x !== f.x)) continue;
    if (!r.r) o.out += r.n; else if (!r.t) o.hold += r.n; else { o.n += r.n; o.e += r.e; o.seg[r.s] = (o.seg[r.s] || 0) + r.n; o.br[r.b] = (o.br[r.b] || 0) + r.n; }
  }
  return o;
}
const words = () => [F.a.size ? [...F.a].map((a) => ACTION[a][0]).join(' + ') : 'all four reasons', F.q.size && [...F.q].sort().map((q) => BAND[q].toLowerCase()).join(' + '), F.s.size && [...F.s].map((s) => SEGNAME[s]).join(' + '), F.c.size && [...F.c].map((c) => CH[c]).join(' + '), F.b && brandName(F.b), F.x && axeName(F.x)].filter(Boolean).join(', ');
function prompt() {
  const q = [], Q = (set) => [...set].map((x) => `'${x}'`).join(', ');
  if (F.a.size) q.push(`action in (${Q(F.a)})`); if (F.q.size) q.push(`band in (${[...F.q].sort().join(', ')})`); if (F.s.size) q.push(`segment in (${Q(F.s)})`); if (F.c.size === 1) q.push(F.c.has('store') ? 'store is not null' : 'store is null'); if (F.b) q.push(`brand = '${F.b}'`); if (F.x) q.push(`favourite category ${F.x}`);
  return `Build the contact list "${words()}" as an Excel from the table contact_list${q.length ? ` where ${q.join(' and ')}` : ''}. About ${n0(last.n)} customers are expected. One sheet for Insider (Insider id, customer id, reason, suggested product), and one for the stores (store, card number, segment, tier, last purchase, reason), best first. Give me the total first.`;
}
function draw(focus) {
  const S = last = count(cube, F), has = (set, v) => !set.size || set.has(v), top = (o, name) => Object.entries(o).map(([k, n]) => ({ k: name(k), n })).sort((a, b) => b.n - a.n);
  const opts = (k, name) => [...new Set(cube.map((r) => r[k]))].filter((v) => v !== 'OTHER BRANDS' && v !== '?').sort((a, b) => name(a).localeCompare(name(b))).map((v) => [v, name(v)]);
  P.set({
    period: `As of ${fdateY(ov.as_of)}`, say: S.n ? `${nf.format(S.n)} customers to contact: ${words()}.` : 'Nobody matches. Remove a filter.',
    tools: [h('div', { class: 'panel choose' }, group('Reason', F.a, Object.entries(ACTION).map(([k, v]) => [k, v[0]])), group('Best first', F.q, Object.entries(BAND).map(([k, v]) => [+k, v])), group('Segment', F.s, Object.keys(SEGNAME).filter((s) => s !== '(none)' && cube.some((r) => r.s === s)).map((s) => [s, SEGNAME[s]])), group('Channel', F.c, Object.entries(CH)),
      h('div', { class: 'row' }, select('Brand', [['', 'All brands'], ...opts('b', brandName)], F.b, (v) => { F.b = v; draw(); }), select('Category', [['', 'All categories'], ...opts('x', axeName)], F.x, (v) => { F.x = v; draw(); }), h('button', { type: 'button', class: 'ghost', onclick: () => { clear(); draw(); } }, 'Clear'), h('button', { type: 'button', class: 'btn', disabled: !S.n, onclick: () => askKor(prompt()) }, 'Build the file with KOR'), h('button', { type: 'button', class: 'ghost', disabled: !S.n || !cap.db, onclick: keep }, 'Save this list'), msg))],
    kpis: [['To contact', n0(S.n), 'reachable in Insider'], ['Expected sales, 30 days', eurS(S.e), S.n ? `€${(S.e / S.n).toFixed(2)} each` : null], ['Held back', n0(S.hold), 'to measure the effect'], ['Not reachable', n0(S.out), 'no Insider profile']],
    charts: [pair(chart({ title: 'By segment', bars: 1, draw: (b) => bars(b, top(S.seg, (k) => SEGNAME[k] || k), 'k', 'n', n0) }), chart({ title: 'By favourite brand', bars: 1, draw: (b) => bars(b, top(S.br, brandName).slice(0, 8), 'k', 'n', n0) }))],
    how: [['Who is in', 'Customers with a reason to hear from you, over every purchase loaded. One in ten is held back so the effect can be measured.'], ['Order', `Best first by expected sales: how likely similar customers were to buy in the last 30 days, times their usual ticket. On ${nf.format(ov.ranking.customers)} customers the ranking had not seen, the best tenth bought ${ov.ranking.top_decile_lift.toFixed(1)} times as often as average.`], ['Expected sales', 'What they would probably spend anyway. A campaign is worth what it adds on top.'], ['Consent', 'Marketing consent is not in our files. Insider applies it when you send.'], F.b || F.x ? ['Store table', 'It does not follow the brand and category filters.'] : null],
  });
  const by = {}; if (has(F.c, 'store')) for (const r of stores) if (has(F.a, r.a) && has(F.s, r.s) && has(F.q, r.q)) { const o = by[r.st] ||= { st: r.st, n: 0, e: 0 }; o.n += r.n; o.e += r.e; }
  T.set(Object.values(by)); if (focus) $$('button', P.box).find((b) => b.dataset.k === focus)?.focus();
}
const msg = h('span', { class: 'muted', role: 'status' });
async function keep() {
  msg.textContent = 'Saving…';
  try {
    await cap.db.collection('audiences').doc('a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)).set({ name: words().slice(0, 80), filters: { actions: [...F.a], segments: [...F.s], channels: [...F.c], bands: [...F.q].sort(), brand: F.b || null, category: F.x || null, reachable_only: true }, summary: words(), to_contact: last.n, holdout: last.hold, status: 'requested', at: new Date().toISOString(), tenant: 'mrn' });
    msg.textContent = 'Saved below.';
  } catch (e) { msg.textContent = 'Not saved: ' + (e.message || e.code || e); }
}
function listen() {
  if (!cap.db || stop) { if (cap.done) draw(); return; } draw();
  const saved = grid(R, { title: 'Saved lists', key: 'id', sort: 'at', one: 'list', many: 'lists', empty: 'None yet.', cols: [{ k: 'name', l: 'List' }, { k: 'to_contact', l: 'To contact', n: 1, f: (r) => n0(r.to_contact) }, { k: 'at', l: 'Saved', n: 1, f: (r) => r.at ? fdate(r.at.slice(0, 10)) : '—' }, { k: 'open', l: '', fixed: 1, f: (r) => h('button', { type: 'button', class: 'ghost', onclick: () => { const f = r.filters || {}; clear(); for (const [s, v] of [[F.a, f.actions], [F.s, f.segments], [F.c, f.channels], [F.q, f.bands]]) for (const x of v || []) s.add(x); F.b = f.brand || ''; F.x = f.category || ''; draw(); scrollTo(0, 0); } }, 'Open') }, { k: 'del', l: '', fixed: 1, f: (r) => twice('Delete', () => cap.db.collection('audiences').doc(r.id).delete()) }] });
  stop = cap.db.collection('audiences').onSnapshot((snap) => saved.set(snap.docs.map((d) => ({ id: d.id, ...d.data() }))), () => saved.set([], { o: { empty: 'The saved lists could not be loaded.' } })) || 1;
}
