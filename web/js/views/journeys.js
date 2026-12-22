/* Customer journeys: last Christmas's card holders, followed from category to channel to behaviour to return. */
import { $, h, J, svgEl, nf, nS, eurS, share, fdate, fdateY, brandName, segmented, showTip, hideTip, calm } from '../core.js';
import { media } from '../data.js';
import { askNow } from './ask.js';

const JX = { f: {}, m: 'n' };
const FLOW = ['axe', 'ch', 'promo', 'seg', 'back'];
const FLOWLAB = { axe: 'What they buy', ch: 'Where', promo: 'Price behaviour', seg: 'Who they are', back: 'Came back?' };
const PERSONA_NOTE = {
  'Christmas gifters': 'One visit, mostly gift sets: they shop for others once a year.',
  'Deal hunters': 'More than a third of what they spend is discount.',
  'Big-basket regulars': '€400+ over the season and at least two visits.',
  'Omnichannel regulars': 'Buy both in store and on the e-shop.',
  'Brand devotees': 'Seven euros in ten go to one brand, over two visits or more.',
  'Skincare ritualists': 'Skincare is their main category: a product that runs out.',
  'Everyday regulars': 'Several visits, no single strong trait.',
  'One-visit shoppers': 'Came once, for themselves.'
};
export async function init() {
  const J0 = await J('journey'); JX.d = J0;
  const C = Object.fromEntries(J0.cols.map((c, i) => [c, i])); JX.C = C;
  JX.val = (r, d) => d === 'back' ? (r[C.back] ? 'Back' : 'Not yet') : J0.values[d][r[C[d]]];
  const add = $('#jx-add');
  add.append(...J0.dims.filter((d) => d !== 'persona').map((d) => { const g = document.createElement('optgroup'); g.label = J0.label[d]; g.append(...J0.values[d].map((v) => new Option(nice(d, v), d + '|' + v))); return g; }));
  add.addEventListener('change', () => { if (!add.value) return; const [d, v] = add.value.split('|'); JX.f[d] = v; add.value = ''; drawJourneys(); });
  segmented($('#jx-measure'), JX.m, (v) => { JX.m = v; drawFlow(); });
  JX.all = stats(J0.rows);
  JX.crm = await media();
  drawBrief(); drawJourneys();
  new ResizeObserver(() => drawFlow()).observe($('#jx-flow'));
}
function jmatch(r) { for (const [d, v] of Object.entries(JX.f)) if (JX.val(r, d) !== v) return false; return true; }
function stats(rows) {
  const C = JX.C, s = { n: 0, net: 0, back: 0, backNet: 0, riskNet: 0, net26: 0, t: 0 };
  for (const r of rows) { const n = r[C.n]; s.n += n; s.net += r[C.net25]; s.t += r[C.tickets]; if (r[C.back]) { s.back += n; s.net26 += r[C.net26]; s.backNet += r[C.net25]; } else s.riskNet += r[C.net25]; }
  s.rate = s.n ? s.back / s.n : 0; s.avg = s.n ? s.net / s.n : 0; return s;
}
function by(rows, d) { const o = {}; for (const r of rows) { const k = JX.val(r, d); (o[k] || (o[k] = [])).push(r); } return o; }
const DEFINES = { 'Big-basket regulars': ['val', 'freq'], 'Christmas gifters': ['gift', 'freq'], 'Deal hunters': ['promo'], 'Omnichannel regulars': ['ch'], 'Skincare ritualists': ['axe'], 'One-visit shoppers': ['freq'], 'Brand devotees': ['freq'] };
function lifts(rows, S) {
  const out = [], C = JX.C, skip = DEFINES[JX.f.persona] || [];
  for (const d of JX.d.dims) {
    if (JX.f[d] || skip.includes(d)) continue;
    const tot = {}, sel = {};
    for (const r of JX.d.rows) { const k = JX.val(r, d); tot[k] = (tot[k] || 0) + r[C.n]; }
    for (const r of rows) { const k = JX.val(r, d); sel[k] = (sel[k] || 0) + r[C.n]; }
    for (const k in sel) { const sh = sel[k] / S.n, ref = tot[k] / JX.all.n; if (sh >= .12 && sh / ref >= 1.3) out.push({ d, k, sh, lift: sh / ref }); }
  }
  return out.sort((a, b) => b.lift * b.sh - a.lift * a.sh).slice(0, 4);
}
const pc = share, nice = (d, v) => d === 'brand' ? brandName(v) : v;
const times = (x) => x >= 1 ? x.toFixed(1) + '×' : pc(x);
function lever(S, L) {
  const has = (d, k) => JX.f[d] === k || L.some((l) => l.d === d && l.k === k);
  const crm = (JX.crm && JX.crm.crm_years) || [], y = Object.fromEntries(crm.filter((r) => r.y === 2026).map((r) => [r.ch, r]));
  const rpk = (ch) => y[ch] && y[ch].sent ? y[ch].rev / y[ch].sent * 1000 : null;
  const sms = rpk('sms'), em = rpk('email');
  const chLine = sms && em ? (sms > em ? ` SMS earns €${sms.toFixed(0)} per 1,000 messages this year against €${em.toFixed(0)} for email, so lead with SMS where you have the number.` : ` Email earns €${em.toFixed(0)} per 1,000 messages against €${sms.toFixed(0)} for SMS, so email first.`) : '';
  if (has('gift', 'Gift sets')) return 'Before Christmas, remind them of the gift sets they bought last year and put them on the store lists. From January, give them a reason to buy for themselves.' + chLine;
  if (has('promo', 'Deal-driven')) return 'Lead with the offer, not the brand: they come for the discount. Keep them on the weekend promotions and out of full-price launches, or margin pays for traffic that would come anyway.';
  if (has('ch', 'E-shop only')) return 'Reach them online: an email or SMS that lands on the e-shop with their brand. A store invitation will not move them.' + chLine;
  if (has('ch', 'Store + e-shop')) return 'Your best-behaved customers. Protect them: early access and click-and-collect, not discounts.';
  if (has('axe', 'Skincare') || JX.f.persona === 'Skincare ritualists') return 'Use the replenishment clock: message them when their product runs out, from their own store. This is the engine\'s replenish action.';
  if (has('seg', 'VIP & loyal') || JX.f.persona === 'Big-basket regulars') return 'Personal, not promotional: a call or note from their store adviser and a private event. Holding them matters more than any one sale.';
  if (has('freq', '1 visit')) return 'A second visit is the whole game: one reason to come back in the next four weeks, tied to what they bought.' + chLine;
  return 'Target them with the engine\'s Christmas comeback list, keep the 10% holdout, and judge it on the lift, not on opens.' + chLine;
}
function drawBrief() {
  const A = JX.all, rows = JX.d.rows, P = by(rows, 'persona'), ps = Object.entries(P).map(([k, r]) => ({ k, ...stats(r) }));
  const conc = ps.map((p) => ({ ...p, idx: (p.net / A.net) / (p.n / A.n) })).sort((a, b) => b.idx - a.idx)[0];
  const risk = ps.slice().sort((a, b) => b.riskNet - a.riskNet)[0];
  const CH = Object.fromEntries(Object.entries(by(rows, 'ch')).map(([k, r]) => [k, stats(r)]));
  const PR = Object.fromEntries(Object.entries(by(rows, 'promo')).map(([k, r]) => [k, stats(r)]));
  const omni = CH['Store + e-shop'], so = CH['Store only'], eo = CH['E-shop only'];
  const items = [
    [`${conc.k} are ${pc(conc.n / A.n)} of customers and ${pc(conc.net / A.net)} of Christmas revenue.`, `Each spent €${conc.avg.toFixed(0)} last season against €${A.avg.toFixed(0)} on average, and ${pc(conc.rate, 1)} have been back since (${pc(A.rate, 1)} overall).`, 'Keep them personal and away from blanket discounts.', { persona: conc.k }],
    [`The biggest pool not back yet is ${risk.k.toLowerCase()}: €${(risk.riskNet / 1e6).toFixed(1)}M of last Christmas.`, `${nf.format(risk.n - risk.back)} customers, ${pc(risk.rate, 1)} back so far. ${PERSONA_NOTE[risk.k] || ''}`, lever({}, [{ d: 'persona', k: risk.k }]).split('.')[0] + '.', { persona: risk.k }],
    [`Customers who use both store and e-shop come back ${(omni.rate / so.rate).toFixed(1)}× more than store-only ones.`, `${pc(omni.rate, 1)} against ${pc(so.rate, 1)} in store only and ${pc(eo.rate, 1)} online only. They are only ${pc(omni.n / A.n, 1)} of customers.`, 'Every click-and-collect or e-shop-to-store nudge is worth more than it looks.', { ch: 'Store + e-shop' }],
    [`Deal-driven shoppers come back ${PR['Deal-driven'].rate > PR['Full price'].rate ? 'more' : 'less'} than full-price ones: ${pc(PR['Deal-driven'].rate, 1)} against ${pc(PR['Full price'].rate, 1)}.`, `They are ${pc(PR['Deal-driven'].n / A.n)} of customers and ${pc(PR['Deal-driven'].net / A.net)} of revenue.`, PR['Deal-driven'].rate > PR['Full price'].rate ? 'Discounts are bringing them back; watch the margin they cost.' : 'Discounts bought last Christmas, not loyalty.', { promo: 'Deal-driven' }]];
  $('#jx-brief').replaceChildren(...items.slice(0, 3).map(([t, e, mv, f]) => { const b = h('button', { type: 'button', class: 'bi' }, h('b', {}, t), h('span', {}, e), h('em', {}, mv)); b.addEventListener('click', () => { JX.f = { ...f }; drawJourneys(); $('#jx-flow').scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'center' }); }); return b; }));
  const w = JX.d.window;
  $('#jx-title').textContent = `${conc.k} carry Christmas; ${risk.k.toLowerCase()} are the money still on the table`;
  $('#jx-lede').textContent = `${nf.format(A.n)} card holders who shopped between ${fdate(w.base_from)} and ${fdateY(w.base_to)}, followed to ${fdateY(w.back_to)}. “Back” means at least one more purchase since ${fdateY(w.back_from)}; 7–29 November is not loaded, so a few who only came then count as absent.`;
}
function drawJourneys() {
  const rows = JX.d.rows.filter(jmatch), S = stats(rows); JX.rows = rows; JX.S = S;
  const crumbs = Object.entries(JX.f).map(([d, v]) => { const b = h('button', { type: 'button', class: 'crumb', 'aria-label': 'Remove ' + v }, h('small', {}, d === 'back' ? 'Came back' : JX.d.label[d]), nice(d, v), h('i', { 'aria-hidden': 'true' }, '×')); b.addEventListener('click', () => { delete JX.f[d]; drawJourneys(); }); return b; });
  $('#jx-crumbs').replaceChildren(...(crumbs.length ? crumbs : [h('span', { class: 'muted' }, 'All customers')]));
  if (crumbs.length > 1) { const c = h('button', { type: 'button', class: 'ghost sm' }, 'Clear'); c.addEventListener('click', () => { JX.f = {}; drawJourneys(); }); $('#jx-crumbs').append(c); }
  drawFlow(); drawPersonas(); drawSide(rows, S);
}
function drawPersonas() {
  const A = JX.all, base = JX.d.rows.filter((r) => { for (const [d, v] of Object.entries(JX.f)) if (d !== 'persona' && JX.val(r, d) !== v) return false; return true; });
  const P = Object.entries(by(base, 'persona')).map(([k, r]) => ({ k, ...stats(r) })).sort((a, b) => b.net - a.net), T = stats(base), mx = Math.max(...P.map((p) => p.rate), A.rate);
  $('#jx-personas').replaceChildren(h('div', { class: 'ph' }, h('span', {}, 'Behaviour'), h('span', { class: 'n' }, 'Customers'), h('span', { class: 'n' }, 'Share of Christmas €'), h('span', {}, 'Back so far, against ' + pc(T.rate, 1) + ' for this view')),
    ...P.map((p) => {
      const on = JX.f.persona === p.k, b = h('button', { type: 'button', class: 'pr' + (on ? ' on' : ''), 'aria-pressed': on },
        h('span', { class: 'pn' }, h('b', {}, p.k), h('small', {}, PERSONA_NOTE[p.k] || '')), h('span', { class: 'n' }, nS(p.n)), h('span', { class: 'n' }, pc(p.net / T.net)),
        h('span', { class: 'rb' }, h('span', { class: 'rt' }, h('span', { class: 'rf' + (p.rate >= T.rate ? ' hi' : ''), style: `width:${p.rate / mx * 100}%` }), h('span', { class: 'ra', style: `left:${T.rate / mx * 100}%` })), h('span', { class: 'rv' }, pc(p.rate, 1))));
      b.addEventListener('click', () => { if (on) delete JX.f.persona; else JX.f.persona = p.k; drawJourneys(); }); return b;
    }));
}
function drawFlow() {
  const box = $('#jx-flow'), W = Math.max(box.clientWidth, 720), H = box.clientHeight; if (!box.clientWidth || !JX.rows) return;
  const rows = JX.rows, C = JX.C, M = JX.m === 'n' ? C.n : C.net25, cols = FLOW, gap = 6, top = 28, nw = Math.min(16, W / 60), RM = 104, colX = (i) => i * (W - nw - RM) / (cols.length - 1);
  const order = (d) => d === 'back' ? ['Back', 'Not yet'] : JX.d.values[d];
  const tot = rows.reduce((a, r) => a + r[M], 0) || 1;
  const nodes = cols.map((d, i) => { const vals = {}; for (const r of rows) { const k = JX.val(r, d); vals[k] = (vals[k] || 0) + r[M]; } const list = order(d).filter((k) => vals[k] > 0); const free = H - top - gap * (list.length - 1); let y = top; return list.map((k) => { const hgt = Math.max(2, vals[k] / tot * free); const n = { d, k, v: vals[k], x: colX(i), y, h: hgt, i }; y += hgt + gap; return n; }); });
  const find = (i, k) => nodes[i].find((n) => n.k === k);
  const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, width: W });
  cols.forEach((d, i) => { const t = svgEl('text', { x: colX(i), y: 14, 'text-anchor': 'start', class: 'ch' }); t.textContent = FLOWLAB[d]; svg.append(t); });
  for (let i = 0; i < cols.length - 1; i++) {
    const L = {}; for (const r of rows) { const a = JX.val(r, cols[i]), b = JX.val(r, cols[i + 1]); const k = a + '\u0001' + b; L[k] = (L[k] || 0) + r[M]; }
    const outY = {}, inY = {};
    for (const n of nodes[i]) outY[n.k] = n.y; for (const n of nodes[i + 1]) inY[n.k] = n.y;
    const links = Object.entries(L).map(([k, v]) => { const [a, b] = k.split('\u0001'); return { a, b, v }; }).sort((p, q) => order(cols[i]).indexOf(p.a) - order(cols[i]).indexOf(q.a) || order(cols[i + 1]).indexOf(p.b) - order(cols[i + 1]).indexOf(q.b));
    for (const l of links) {
      const A = find(i, l.a), B = find(i + 1, l.b); if (!A || !B) continue;
      const wA = l.v / A.v * A.h, wB = l.v / B.v * B.h, y0 = outY[l.a], y1 = inY[l.b]; outY[l.a] += wA; inY[l.b] += wB;
      const x0 = A.x + nw, x1 = B.x, mx = (x0 + x1) / 2;
      const p = svgEl('path', { d: `M${x0},${y0}C${mx},${y0} ${mx},${y1} ${x1},${y1}L${x1},${y1 + wB}C${mx},${y1 + wB} ${mx},${y0 + wA} ${x0},${y0 + wA}Z`, class: 'lk' + (cols[i + 1] === 'back' ? (l.b === 'Back' ? ' lb' : ' ln') : '') });
      p.addEventListener('pointermove', (e) => showTip(e, `${l.a} → ${l.b}: ${JX.m === 'n' ? nf.format(l.v) + ' customers' : eurS(l.v)}`)); p.addEventListener('pointerleave', hideTip);
      svg.append(p);
    }
  }
  for (const col of nodes) for (const n of col) {
    const on = n.d === 'back' ? JX.f.back === n.k : JX.f[n.d] === n.k;
    const g = svgEl('g', { class: 'nd' + (on ? ' on' : '') + (n.d === 'back' ? (n.k === 'Back' ? ' nb' : ' nn') : ''), tabindex: 0, role: 'button', 'aria-label': `${FLOWLAB[n.d]}: ${n.k}` });
    g.append(svgEl('rect', { x: n.x, y: n.y, width: nw, height: n.h, rx: 2 }));
    if (n.h >= 14) {
      const t = svgEl('text', { x: n.x + nw + 6, y: n.y + Math.min(n.h / 2, 16) + 4, 'text-anchor': 'start', class: 'nl' });
      t.textContent = `${n.k} ${pc(n.v / tot)}`; g.append(t);
    }
    const act = () => { if (on) delete JX.f[n.d]; else JX.f[n.d] = n.k; drawJourneys(); };
    g.addEventListener('click', act); g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(); } });
    g.addEventListener('pointermove', (e) => showTip(e, `${n.k}: ${JX.m === 'n' ? nf.format(n.v) + ' customers' : eurS(n.v)} · ${pc(n.v / tot, 1)}`)); g.addEventListener('pointerleave', hideTip);
    svg.append(g);
  }
  const at = box.scrollLeft; box.replaceChildren(svg); box.scrollLeft = at;
}
function drawSide(rows, S) {
  const A = JX.all, side = $('#jx-side');
  if (!S.n) { side.replaceChildren(h('h3', {}, 'No customers'), h('p', {}, 'Nobody matches all of these. Remove a filter.')); return; }
  const L = lifts(rows, S), idx = S.rate / A.rate, name = Object.keys(JX.f).length ? (JX.f.persona || Object.entries(JX.f).map(([d, v]) => nice(d, v)).join(' · ')) : 'All customers';
  const verdict = !Object.keys(JX.f).length ? 'The whole base, for reference.' : idx >= 1.25 ? `Coming back ${idx.toFixed(1)}× faster than average.` : idx <= .8 ? `Coming back at ${pc(idx)} of the average pace.` : 'Coming back at about the average pace.';
  const trait = L.map((l) => h('li', {}, h('b', {}, nice(l.d, l.k)), ` ${pc(l.sh)} of this group, ${times(l.lift)} the norm`, h('small', {}, JX.d.label[l.d])));
  const ask = h('button', { type: 'button', class: 'ghost' }, 'Ask Claude about this group');
  ask.addEventListener('click', () => { const q = `Tell me about this customer group (${name}): ${nf.format(S.n)} customers, ${eurS(S.net)} Christmas 2025 spend, ${pc(S.rate, 1)} back since vs ${pc(A.rate, 1)} overall. Traits: ${L.map((l) => `${nice(l.d, l.k)} ${times(l.lift)}`).join(', ')}. What should we do this week?`; location.hash = '#ask'; askNow(q); });
  const toAud = h('a', { class: 'btn', href: '#audiences', onclick: () => pick() }, 'Build the audience');
  side.replaceChildren(h('div', { class: 'sa' },
    h('p', { class: 'kick' }, 'This group'), h('h3', { class: 'sn' }, name), h('p', { class: 'verdict' }, verdict),
    h('dl', { class: 'facts' },
      h('div', {}, h('dt', {}, 'Customers'), h('dd', {}, nf.format(S.n)), h('small', {}, pc(S.n / A.n, 1) + ' of the base')),
      h('div', {}, h('dt', {}, 'Christmas 2025 spend'), h('dd', {}, eurS(S.net)), h('small', {}, `€${S.avg.toFixed(0)} each`)),
      h('div', {}, h('dt', {}, 'Back so far'), h('dd', { class: idx >= 1 ? 'up' : 'down' }, pc(S.rate, 1)), h('small', {}, 'vs ' + pc(A.rate, 1))),
      h('div', {}, h('dt', {}, 'Not back yet'), h('dd', {}, eurS(S.riskNet)), h('small', {}, 'of last year\'s spend')))),
    h('div', { class: 'sb' },
      L.length ? [h('p', { class: 'kick' }, 'What sets them apart'), h('ul', { class: 'traits' }, ...trait)] : h('p', { class: 'muted sm' }, 'Pick a behaviour below or click a block in the flow to see what sets a group apart.'),
      h('p', { class: 'kick' }, 'The move'), h('p', { class: 'move' }, lever(S, L)),
      h('div', { class: 'row' }, toAud, ask)));
}
/** Carry what this group has in common with the audience builder. */
function pick() {
  const f = JX.f, SEG = { 'VIP & loyal': ['VIP', 'LOYAL'], Regular: ['REGULAR'], 'One-off & new': ['ONE-OFFS', 'NEW'], Lapsed: ['LAPSED', 'INACTIVE'] };
  dispatchEvent(new CustomEvent('audience:pick', { detail: { actions: ['christmas_comeback'], segments: SEG[f.seg] || [], channels: { 'Store only': ['store'], 'E-shop only': ['e-shop'] }[f.ch] || [], brand: f.brand && f.brand !== 'Other brands' ? f.brand : '' } }));
}
