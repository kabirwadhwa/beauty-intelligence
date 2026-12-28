/* Behaviours: last Christmas's card holders, from what they buy to whether they came back. */
import { h, J, svgEl, nf, n0, nS, eurS, share, fdate, fdateY, brandName, showTip, hideTip } from '../core.js';
import { media } from '../data.js';
import { page, grid, small, choice, select } from '../ui.js';
import { TABS } from './people.js';

const X = { f: {}, m: 'n' }, FLOW = ['axe', 'ch', 'promo', 'seg', 'back'];
const LAB = { axe: 'What they buy', ch: 'Where', promo: 'Price behaviour', seg: 'Who they are', back: 'Came back?' };
const NOTE = {
  'Christmas gifters': 'One visit, mostly gift sets', 'Deal hunters': 'More than a third of their spend is discount', 'Big-basket regulars': '€400 or more over the season, two visits or more', 'Omnichannel regulars': 'Buy in store and on the e-shop',
  'Brand devotees': 'Seven euros in ten go to one brand', 'Skincare ritualists': 'Skincare is their main category', 'Everyday regulars': 'Several visits, no strong trait', 'One-visit shoppers': 'Came once, for themselves' };
const DEFINES = { 'Big-basket regulars': ['val', 'freq'], 'Christmas gifters': ['gift', 'freq'], 'Deal hunters': ['promo'], 'Omnichannel regulars': ['ch'], 'Skincare ritualists': ['axe'], 'One-visit shoppers': ['freq'], 'Brand devotees': ['freq'] };
const nice = (d, v) => d === 'brand' ? brandName(v) : v;
let P, T, D, C;
const val = (r, d) => d === 'back' ? (r[C.back] ? 'Back' : 'Not yet') : D.values[d][r[C[d]]];
const by = (rows, d) => { const o = {}; for (const r of rows) (o[val(r, d)] ||= []).push(r); return o; };
function stats(rows) { const s = { n: 0, net: 0, back: 0, risk: 0 }; for (const r of rows) { s.n += r[C.n]; s.net += r[C.net25]; if (r[C.back]) s.back += r[C.n]; else s.risk += r[C.net25]; } s.rate = s.n ? s.back / s.n : 0; s.avg = s.n ? s.net / s.n : 0; return s; }

export async function init() {
  D = await J('journey'); C = Object.fromEntries(D.cols.map((c, i) => [c, i])); X.all = stats(D.rows);
  X.crm = Object.fromEntries((await media()).crm_years.filter((r) => r.y === 2026).map((r) => [r.ch, r.sent ? r.rev / r.sent * 1000 : 0]));
  P = page('customers-journeys', 'Customers', TABS);
  T = grid(P.table, { title: 'Behaviours', key: 'k', sort: 'net', many: 'behaviours', on: (r) => X.f.persona === r.k, onrow: (r) => { X.f.persona === r.k ? delete X.f.persona : X.f.persona = r.k; draw(); },
    cols: [{ k: 'k', l: 'Behaviour', f: (r) => small(r.k, NOTE[r.k] || '') }, { k: 'n', l: 'Customers', n: 1, f: (r) => n0(r.n) }, { k: 'avg', l: 'Spend each', n: 1, f: (r) => '€' + r.avg.toFixed(0) }, { k: 'sh', l: 'Share of sales', n: 1, f: (r) => share(r.sh) }, { k: 'rate', l: 'Came back', n: 1, f: (r) => share(r.rate, 1) }, { k: 'risk', l: 'Not back yet', n: 1, f: (r) => eurS(r.risk) }] });
  draw();
}
function traits(rows, S) {
  const out = [], skip = DEFINES[X.f.persona] || [];
  for (const d of D.dims) { if (X.f[d] || skip.includes(d)) continue; const all = by(D.rows, d), sel = by(rows, d); for (const k in sel) { const sh = stats(sel[k]).n / S.n, ref = stats(all[k]).n / X.all.n; if (sh >= .12 && sh / ref >= 1.3) out.push({ d, k, sh, lift: sh / ref }); } }
  return out.sort((a, b) => b.lift * b.sh - a.lift * a.sh).slice(0, 3);
}
function move(L) {
  const has = (d, k) => X.f[d] === k || L.some((l) => l.d === d && l.k === k), { sms, email } = X.crm;
  if (has('gift', 'Gift sets')) return ['Give them a reason to buy for themselves', 'They shop for others once a year. Start in January.'];
  if (has('promo', 'Deal-driven')) return ['Lead with the offer, not the brand', 'Keep them on the weekend promotions and out of full-price launches.'];
  if (has('ch', 'E-shop only')) return ['Reach them online', 'An email or SMS that opens on their brand in the e-shop.'];
  if (has('ch', 'Store + e-shop')) return ['Protect them', 'Early access and click and collect, not discounts.'];
  if (has('axe', 'Skincare') || X.f.persona === 'Skincare ritualists') return ['Write when the product runs out', 'Use the replenish list, sent from their own store.'];
  if (has('seg', 'VIP & loyal') || X.f.persona === 'Big-basket regulars') return ['Call them', 'A personal note from their store adviser and a private event.'];
  if (has('freq', '1 visit')) return ['Win the second visit', 'One reason to come back within four weeks, tied to what they bought.'];
  return ['Work the Christmas comeback list', sms && email ? `SMS earns €${sms.toFixed(0)} per 1,000 messages this year, email €${email.toFixed(0)} (Insider).` : 'Keep one customer in ten out, to measure the effect.'];
}
function draw() {
  const rows = D.rows.filter((r) => Object.entries(X.f).every(([d, v]) => val(r, d) === v)), S = stats(rows), A = X.all, L = S.n ? traits(rows, S) : [], w = D.window, on = Object.keys(X.f).length, name = on ? Object.entries(X.f).map(([d, v]) => nice(d, v)).join(', ') : 'All customers';
  const add = select('Add a filter', [['', 'Add a filter'], ...D.dims.filter((d) => d !== 'persona').flatMap((d) => D.values[d].map((v) => [d + '|' + v, `${D.label[d]}: ${nice(d, v)}`]))], '', (v) => { const [d, x] = v.split('|'); X.f[d] = x; draw(); });
  const [t, s] = move(L);
  P.set({
    period: `Shoppers of ${fdate(w.base_from)} – ${fdateY(w.base_to)}, followed to ${fdateY(w.back_to)}`,
    say: on ? `${name}: ${S.n ? (S.rate / A.rate >= 1.1 ? `they come back ${(S.rate / A.rate).toFixed(1)} times as often as average.` : S.rate / A.rate <= .9 ? `they come back less than average, ${share(S.rate, 1)} against ${share(A.rate, 1)}.` : 'they come back about as often as average.') : 'nobody matches. Remove a filter.'}` : `${share(A.rate)} of last Christmas’s ${nS(A.n)} shoppers have bought again. Click a block or a behaviour to follow a group.`,
    ask: () => `Tell me about this customer group: ${name}, among people who bought between ${fdateY(w.base_from)} and ${fdateY(w.base_to)}. How do they differ, what do they buy, and what should we send them?`,
    tools: [add, choice('Show', [['n', 'Customers'], ['net25', 'Christmas sales']], X.m, (v) => { X.m = v; draw(); }), ...Object.entries(X.f).map(([d, v]) => h('button', { type: 'button', class: 'crumb', 'aria-label': 'Remove ' + v, onclick: () => { delete X.f[d]; draw(); } }, d === 'back' ? (v === 'Back' ? 'Came back' : 'Not back yet') : nice(d, v), ' ×'))],
    kpis: [['Customers', n0(S.n), share(S.n / A.n, 1) + ' of all'], ['Spend last Christmas', eurS(S.net), `€${S.avg.toFixed(0)} each`], ['Came back', share(S.rate, 1), 'average ' + share(A.rate, 1)], ['Not back yet', eurS(S.risk), 'of last season’s sales']],
    chart: { title: 'From what they buy to whether they came back', cls: 'flow', draw: (b) => { X.rows = rows; if (!X.ro) (X.ro = new ResizeObserver(() => flow(b))).observe(b); flow(b); } },
    todo: { title: on ? 'What to do with this group' : 'What to do', rows: [{ t, s, href: '#customers-lists', onclick: pick, go: 'Build the list' }, ...(L.length ? [{ t: 'What sets them apart', s: L.map((l) => `${nice(l.d, l.k)} (${share(l.sh)}, ${l.lift.toFixed(1)} times the norm)`).join(', ') + '.' }] : [])] },
    how: [['Came back', `At least one more purchase between ${fdateY(w.back_from)} and ${fdateY(w.back_to)}.`], ['Columns', 'Each column splits the same customers another way.'], ['Period', 'Files of October and November 2025 hold only tickets with a promotion.']],
  });
  const base = D.rows.filter((r) => Object.entries(X.f).every(([d, v]) => d === 'persona' || val(r, d) === v)), tot = stats(base);
  T.set(Object.entries(by(base, 'persona')).map(([k, r]) => { const s2 = stats(r); return { k, ...s2, sh: s2.net / tot.net }; }));
}
/** What this group has in common, carried to the contact lists. */
function pick() {
  const f = X.f, SEG = { 'VIP & loyal': ['VIP', 'LOYAL'], Regular: ['REGULAR'], 'One-off & new': ['ONE-OFFS', 'NEW'], Lapsed: ['LAPSED', 'INACTIVE'] };
  dispatchEvent(new CustomEvent('audience:pick', { detail: { actions: ['christmas_comeback'], segments: SEG[f.seg] || [], channels: { 'Store only': ['store'], 'E-shop only': ['e-shop'] }[f.ch] || [], brand: f.brand && f.brand !== 'Other brands' ? f.brand : '' } }));
}
function flow(box) {
  if (!box.clientWidth || !X.rows) return; const W = Math.max(box.clientWidth, 720), H = box.clientHeight, rows = X.rows, M = X.m === 'n' ? C.n : C.net25, fmt = (v) => X.m === 'n' ? nf.format(v) + ' customers' : eurS(v);
  const gap = 6, top = 28, nw = Math.min(16, W / 60), colX = (i) => i * (W - nw - 118) / (FLOW.length - 1), order = (d) => d === 'back' ? ['Back', 'Not yet'] : D.values[d], tot = rows.reduce((a, r) => a + r[M], 0) || 1;
  const nodes = FLOW.map((d, i) => { const v = {}; for (const r of rows) { const k = val(r, d); v[k] = (v[k] || 0) + r[M]; } const list = order(d).filter((k) => v[k] > 0), free = H - top - gap * (list.length - 1); let y = top; return list.map((k) => { const n = { d, k, v: v[k], x: colX(i), y, h: Math.max(2, v[k] / tot * free) }; y += n.h + gap; return n; }); });
  const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, width: W });
  FLOW.forEach((d, i) => { const t = svgEl('text', { x: colX(i), y: 14, class: 'ch' }); t.textContent = LAB[d]; svg.append(t); });
  for (let i = 0; i < FLOW.length - 1; i++) {
    const L = new Map(); for (const r of rows) { const k = val(r, FLOW[i]) + '|' + val(r, FLOW[i + 1]); L.set(k, (L.get(k) || 0) + r[M]); }
    const out = {}, into = {}; for (const a of nodes[i]) for (const b of nodes[i + 1]) {
      const v = L.get(a.k + '|' + b.k); if (!v) continue; const wa = v / a.v * a.h, wb = v / b.v * b.h, y0 = a.y + (out[a.k] || 0), y1 = b.y + (into[b.k] || 0); out[a.k] = (out[a.k] || 0) + wa; into[b.k] = (into[b.k] || 0) + wb;
      const x0 = a.x + nw, x1 = b.x, m = (x0 + x1) / 2, p = svgEl('path', { d: `M${x0},${y0}C${m},${y0} ${m},${y1} ${x1},${y1}L${x1},${y1 + wb}C${m},${y1 + wb} ${m},${y0 + wa} ${x0},${y0 + wa}Z`, class: 'lk' + (b.d === 'back' ? (b.k === 'Back' ? ' lb' : ' ln') : '') });
      p.addEventListener('pointermove', (e) => showTip(e, `${a.k}, ${b.k}: ${fmt(v)}`)); p.addEventListener('pointerleave', hideTip); svg.append(p);
    }
  }
  for (const n of nodes.flat()) {
    const on = X.f[n.d] === n.k, g = svgEl('g', { class: 'nd' + (on ? ' on' : '') + (n.d === 'back' ? (n.k === 'Back' ? ' nb' : ' nn') : ''), tabindex: 0, role: 'button', 'aria-label': `${LAB[n.d]}: ${n.k}, ${share(n.v / tot)}` });
    g.append(svgEl('rect', { x: n.x, y: n.y, width: nw, height: n.h, rx: 2 }));
    if (n.h >= 14) { const t = svgEl('text', { x: n.x + nw + 6, y: n.y + Math.min(n.h / 2, 16) + 4, class: 'nl' }); t.textContent = `${n.k} ${share(n.v / tot)}`; g.append(t); }
    const act = () => { hideTip(); on ? delete X.f[n.d] : X.f[n.d] = n.k; draw(); };
    g.addEventListener('click', act); g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(); } }); g.addEventListener('pointermove', (e) => showTip(e, `${n.k}: ${fmt(n.v)}, ${share(n.v / tot, 1)}`)); g.addEventListener('pointerleave', hideTip); svg.append(g);
  }
  const at = box.scrollLeft; box.replaceChildren(svg); box.scrollLeft = at;
}
