{
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const nf = new Intl.NumberFormat('en-GB');
const n0 = (v) => v == null || isNaN(v) ? '—' : nf.format(Math.round(v));
const eur = (v) => v == null || isNaN(v) ? '—' : '€' + nf.format(Math.round(v));
const eurS = (v) => { if (v == null || isNaN(v)) return '—'; const a = Math.abs(v); return (v < 0 ? '−' : '') + '€' + (a >= 1e6 ? (a / 1e6).toFixed(2) + 'M' : a >= 1e4 ? (a / 1e3).toFixed(0) + 'k' : nf.format(Math.round(a))); };
const nS = (v) => v >= 1e6 ? (v / 1e6).toFixed(2) + 'M' : v >= 1e4 ? (v / 1e3).toFixed(0) + 'k' : nf.format(Math.round(v));
const pct = (a, b) => (a == null || !b) ? null : (a / b - 1) * 100;
const pctS = (p) => p == null || !isFinite(p) ? '—' : (p > 0 ? '+' : p < 0 ? '−' : '') + Math.abs(p).toFixed(1) + '%';
function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) { if (v == null || v === false) continue; if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v); }
  for (const k of kids.flat()) if (k != null) e.append(k instanceof Node ? k : String(k));
  return e;
}
const td = (v, cls) => h('td', { class: cls }, v);
const chg = (p, goodUp = true) => h('span', { class: p == null ? '' : (p >= 0) === goodUp ? 'up' : 'down' }, pctS(p));
const kpi = (l, v, d, cls) => h('div', { class: 'kpi ' + (cls || '') }, h('div', { class: 'l' }, l), h('div', { class: 'v' }, v), d ? h('div', { class: 'd' }, d) : null);
function bars(box, rows, label, value, fmtv, refRow) {
  const max = Math.max(...rows.map((r) => r[value] || 0), refRow ? refRow[value] : 0, 1e-9);
  box.replaceChildren(...[...(refRow ? [Object.assign({ _ref: 1 }, refRow)] : []), ...rows].map((r) => h('div', { class: 'bar' + (r._ref ? ' ref' : '') },
    h('span', { class: 't', title: r[label] }, r[label]), h('span', { class: 'tr' }, h('span', { class: 'f', style: `width:${Math.max(0, (r[value] || 0) / max * 100)}%` })), h('span', { class: 'v' }, fmtv(r[value])))));
  if (!rows.length && !refRow) box.replaceChildren(h('p', { class: 'muted sm' }, 'Nothing to show for these filters.'));
}
const tip = $('#tip');
function showTip(e, text) { tip.hidden = false; tip.textContent = text; const x = Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8); tip.style.left = x + 'px'; tip.style.top = (e.clientY - 34) + 'px'; }
const hideTip = () => { tip.hidden = true; };
async function J(p) { const r = await fetch(p); if (!r.ok) throw new Error(p + ' ' + r.status); return r.json(); }

const D = {};
const cap = {};
Promise.resolve().then(async () => {
  try { [cap.db, cap.user] = await Promise.all([claude.use('db'), claude.use('user')]); } catch { }
  try { cap.sample = await claude.use('sample'); } catch { }
  try { cap.dl = await claude.use('downloads'); } catch { }
  dbReady();
});

/* ---------- routing ---------- */
const views = ['insights', 'journeys', 'overview', 'product', 'audiences', 'purchase', 'web', 'media', 'intel', 'ask'];
const inited = {};
function route() {
  const v = views.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'insights';
  for (const x of views) $('#v-' + x).hidden = x !== v;
  for (const a of $$('#nav a')) { if (a.dataset.v === v) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }
  if (!inited[v]) { inited[v] = 1; (INIT[v] || (() => { }))(); }
  scrollTo(0, 0);
}
addEventListener('hashchange', route);

/* ---------- cross-data insights ---------- */
const P0 = (v) => v == null ? '—' : Math.round(v * 100) + '%';
const P1 = (v) => v == null ? '—' : (v * 100).toFixed(1) + '%';
const eurM = (v) => '€' + (v / 1e6).toFixed(v >= 1e7 ? 0 : 1) + 'M';
const kS = (v) => v >= 1e6 ? (v / 1e6).toFixed(2) + 'M' : v >= 1e3 ? Math.round(v / 1e3) + 'k' : nf.format(Math.round(v));
const BRANDNAME = { 'YVES ST LAURENT': 'YSL', 'RODRIGUEZ (NARCISO)': 'Narciso Rodriguez', 'LAUDER': 'Estée Lauder', 'MARIONNAUD SKIN SYSTEME': 'Marionnaud Skin', 'MARIONNAUD MAKE UP': 'Marionnaud Make-up', 'RITUALS COSMETICS': 'Rituals' };
const AXENAME = { ALCOOL: 'Fragrance', SOIN: 'Skincare', MAQUILLAGE: 'Make-up', INSTITUTS: 'Spa treatment', SOLAIRE: 'Suncare', CAPILLAIRE: 'Haircare', DERIVES: 'Bath & body', ACCESSOIRE: 'Accessories' };
const tcase = (s) => BRANDNAME[s] || s.toLowerCase().replace(/(^|[\s.(-])\w/g, (m) => m.toUpperCase());

function lineFig(box, series, o) {
  const W = Math.max(320, box.clientWidth || 560), H = box.clientHeight || 240, m = { l: 48, r: 16, t: 14, b: 28 };
  const xs = series.flatMap((s) => s.pts.map((p) => p[0])), x0 = Math.min(...xs), x1 = Math.max(...xs);
  const ymax = o.ymax || Math.max(...series.flatMap((s) => s.pts.map((p) => p[1] || 0))) * 1.08;
  const X = (x) => m.l + (x - x0) / (x1 - x0 || 1) * (W - m.l - m.r), Y = (y) => m.t + (1 - y / ymax) * (H - m.t - m.b);
  const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': o.label || '' });
  for (const f of [0, .25, .5, .75, 1]) { const y = Y(ymax * f); svg.append(svgEl('line', { x1: m.l, x2: W - m.r, y1: y, y2: y, stroke: 'var(--line)' })); const t = svgEl('text', { x: m.l - 8, y: y + 4, 'text-anchor': 'end' }); t.textContent = o.yfmt(ymax * f); svg.append(t); }
  for (const xv of o.xticks || []) { const t = svgEl('text', { x: X(xv[0]), y: H - 6, 'text-anchor': 'middle' }); t.textContent = xv[1]; svg.append(t); }
  for (const s of series) {
    svg.append(svgEl('polyline', { points: s.pts.filter((p) => p[1] != null).map((p) => X(p[0]) + ',' + Y(p[1])).join(' '), fill: 'none', stroke: s.color || 'var(--pl)', 'stroke-width': 2, 'stroke-dasharray': s.dash ? '5 4' : '', 'stroke-linejoin': 'round' }));
  }
  for (const a of o.marks || []) {
    const s = series[0], p = s.pts.find((q) => q[0] === a[0]); if (!p) continue;
    svg.append(svgEl('circle', { cx: X(p[0]), cy: Y(p[1]), r: 4.5, fill: 'var(--acc)', stroke: 'var(--bg)', 'stroke-width': 2 }));
    const t = svgEl('text', { x: X(p[0]) - 8, y: Y(p[1]) - 10, 'text-anchor': 'end', style: 'fill:var(--ink);font-weight:600' }); t.textContent = a[1]; svg.append(t);
  }
  const cross = svgEl('line', { y1: m.t, y2: H - m.b, stroke: 'var(--mut)', 'stroke-width': 1, opacity: 0 }); svg.append(cross);
  const hit = svgEl('rect', { x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b, fill: 'transparent' }); svg.append(hit);
  hit.addEventListener('mousemove', (e) => {
    const r = svg.getBoundingClientRect(), xv = x0 + ((e.clientX - r.left) * W / r.width - m.l) / (W - m.l - m.r) * (x1 - x0);
    const pts = series.map((s) => s.pts.reduce((b, p) => Math.abs(p[0] - xv) < Math.abs(b[0] - xv) ? p : b));
    cross.setAttribute('x1', X(pts[0][0])); cross.setAttribute('x2', X(pts[0][0])); cross.setAttribute('opacity', .5);
    showTip(e, o.xfmt(pts[0][0]) + ' · ' + series.map((s, i) => (series.length > 1 ? s.name + ' ' : '') + o.yfmt(pts[i][1])).join(' · '));
  });
  hit.addEventListener('mouseleave', () => { cross.setAttribute('opacity', 0); hideTip(); });
  box.replaceChildren(svg);
}
function colFig(box, rows, o) {
  const W = Math.max(320, box.clientWidth || 560), H = box.clientHeight || 240, m = { l: 36, r: 8, t: 14, b: 28 };
  const ymax = Math.ceil(Math.max(...rows.map((r) => r.v)) / 20) * 20, bw = (W - m.l - m.r) / rows.length;
  const Y = (y) => m.t + (1 - y / ymax) * (H - m.t - m.b);
  const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': o.label || '' });
  for (let f = 0; f <= ymax; f += ymax / 4) { svg.append(svgEl('line', { x1: m.l, x2: W - m.r, y1: Y(f), y2: Y(f), stroke: 'var(--line)' })); const t = svgEl('text', { x: m.l - 8, y: Y(f) + 4, 'text-anchor': 'end' }); t.textContent = Math.round(f); svg.append(t); }
  rows.forEach((r, i) => {
    const x = m.l + i * bw, rc = svgEl('rect', { x: x + 1, y: Y(r.v), width: Math.max(1, bw - 2), height: Y(0) - Y(r.v), rx: 3, fill: o.hl && o.hl(r) ? 'var(--acc)' : 'var(--pl)' });
    const hit = svgEl('rect', { x, y: m.t, width: bw, height: H - m.t - m.b, fill: 'transparent' });
    hit.addEventListener('mousemove', (e) => showTip(e, o.tip(r))); hit.addEventListener('mouseleave', hideTip);
    svg.append(rc, hit);
    if (r.x) { const t = svgEl('text', { x: x + bw / 2, y: H - 8, 'text-anchor': 'middle' }); t.textContent = r.x; svg.append(t); }
  });
  box.replaceChildren(svg);
}
function hb(rows, fmt, hl) {
  const box = h('div', { class: 'bars sub' }); bars(box, rows, 'k', 'v', fmt);
  [...box.children].forEach((el, i) => { if (hl && hl(rows[i])) el.classList.add('hl'); el.title = rows[i].tip || ''; });
  return box;
}
function insBlock(no, id, title, paras, figs, move, uses, caveat, chartEl) {
  return h('article', { class: 'ins', id: 'ins-' + id },
    h('div', {}, h('p', { class: 'num' }, 'Finding ' + no), h('h3', {}, title), ...paras.map((t) => h('p', {}, t)),
      move ? h('div', { class: 'move' }, h('b', {}, 'The move'), move) : null,
      h('div', { class: 'uses' }, 'Combines ', ...uses.map((u) => h('span', {}, u))), caveat ? h('p', { class: 'caveat' }, caveat) : null),
    h('div', {}, figs ? h('div', { class: 'figs' }, ...figs) : null, chartEl));
}

async function initInsights() {
  const I = await J('data/insights.json');
  const q4 = I.q4, g = Object.fromEntries(I.q4_groups.map((r) => [r.g, r]));
  const nc = I.new_curve, at = (d) => nc.pts.find((p) => p[0] >= d)[1];
  const r30 = at(28), r90 = at(91), r180 = nc.pts[nc.pts.length - 1][1];
  const one = I.days.find((d) => d.k === 1), allN = I.days.reduce((a, d) => a + d.n, 0), allV = I.days.reduce((a, d) => a + d.net, 0);
  const pc = (p, ch) => I.pace.find((r) => r.p === p && r.ch === ch);
  const tyN = I.pace.filter((r) => r.p === 'ty').reduce((a, r) => a + r.net, 0), lyN = I.pace.filter((r) => r.p === 'ly').reduce((a, r) => a + r.net, 0);
  const st = (p) => pct(pc('ty', p).net, pc('ly', p).net), dr = (p, ch) => -pc(p, ch).disc / pc(p, ch).gross;
  const oc = (p, ch) => I.pace_oct.find((r) => r.p === p && r.ch === ch).net;
  const om = Object.fromEntries(I.omni.map((r) => [r.g, r])), both = om['Store + e-shop'], so = om['Store only'];
  const inst = I.inst.find((r) => r.i), noinst = I.inst.find((r) => !r.i), fi = I.first_inst.find((r) => r.i);
  const qv = I.quiet.find((r) => r.t === 'Privilege VIP'), qd = I.quiet.find((r) => r.t === 'Privilege Diamond');
  const cg = Object.fromEntries(I.crm_groups.map((r) => [r.g, r])), rpk = (r) => r.rev / r.dlv * 1000;
  const ga = I.ga4, gach = Object.fromEntries(ga.ch.map((c) => [c.ch, c]));
  const oneRetVal = g['1 visit'].y / g['1 visit'].r;

  // value at stake
  const V = [
    { id: 'second', t: 'Win the second visit', s: `+5 pts on ${kS(nc.n)} new customers × ${eur(I.rep_value.after)} they spend after visit one`, v: nc.n * .05 * I.rep_value.after },
    { id: 'christmas', t: 'Bring back last Christmas’s one-timers', s: `5% of ${kS(I.q4_onevisit_gone.n)} single-visit shoppers not seen since × ${eur(oneRetVal)}`, v: I.q4_onevisit_gone.n * .05 * oneRetVal },
    { id: 'stores', t: 'Lift the weakest quarter of stores to median', s: `${kS(I.store_gap.cust)} more returning customers × ${eur(I.ret_value)}`, v: I.store_gap.cust * I.ret_value },
    { id: 'vip', t: 'Re-engage quiet VIP & Diamond members', s: `a quarter of ${kS(qv.q + qd.q)} top-tier members silent since summer, at their 2026 spend`, v: .25 * (qv.net + qd.net) },
  ];
  V.sort((a, b) => b.v - a.v);
  const tot = V.reduce((a, r) => a + r.v, 0), vmax = Math.max(...V.map((r) => r.v));
  $('#in-stake').replaceChildren(...V.map((r, i) => h('a', { class: 'sk', href: '#insights', onclick: (e) => { e.preventDefault(); $('#ins-' + r.id).scrollIntoView({ behavior: 'smooth' }); } },
    h('span', { class: 'no' }, String(i + 1).padStart(2, '0')), h('span', { class: 'w' }, h('b', {}, r.t), h('small', {}, r.s)), h('span', { class: 'tr' }, h('i', { style: `width:${r.v / vmax * 100}%` })), h('span', { class: 'v' }, eurM(r.v)))),
    h('div', { class: 'sk tot' }, h('span'), h('span', { class: 'w' }, h('b', {}, 'Together'), h('small', {}, 'before any new customer is acquired')), h('span', { class: 'tr', style: 'background:none' }), h('span', { class: 'v' }, eurM(tot))));

  $('#in-title').textContent = `Marionnaud doesn’t have a traffic problem. It has a second-visit problem.`;
  $('#in-lede').textContent = `${P0(one.n / allN)} of the ${kS(allN)} card holders who shopped in 2026 came on a single day. Only ${P0(r90)} of new customers return within three months, and half of last Christmas’s shoppers never came back. Everything that separates a €100 customer from a €500 one happens after the first ticket: a second category, a second channel, a spa treatment, a store team that follows up. Ten findings, each built by joining at least two of the sources below.`;
  $('#in-kick').textContent = `Cross-data insights · data to ${new Date(I.as_of + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`;
  $('#in-srcs').replaceChildren(...[['Till 2026', `${kS(I.totals.tickets)} tickets`], ['Till Q4 2025', `${kS(I.q4tot.tickets)} tickets`], ['Customer file', 'RFM + preferred store'], ['Loyalty tiers', '3.74M profiles'], ['Insider', `${n0(I.crm_groups.reduce((a, r) => a + r.n, 0))} 2026 campaigns`], ['GA4', 'Nov–Dec sessions & revenue'], ['Product catalogue', 'category & brand']].map(([a, b]) => h('span', {}, h('b', {}, a), ' · ', b)));

  const L = $('#in-list'); L.replaceChildren();
  const fig = (cls) => h('div', { class: 'fig ' + (cls || '') });

  // 1 second visit
  const f1 = fig();
  L.append(insBlock(1, 'second', `Two in three new customers never make a second visit, and the first two weeks decide the most`,
    [`Of ${kS(nc.n)} customers whose first 2026 ticket fell between January and early May (and who had not bought in Q4 2025), ${P0(r30)} were back within 30 days, ${P0(r90)} within 90 and ${P0(r180)} within 180. The first two weeks bring back as many customers as the following four; after that, returns trickle in at a slowly falling rate.`,
     `It matters because the second visit is where value comes from. Single-day customers are ${P0(one.n / allN)} of the base but ${P0(one.net / allV)} of sales. Customers who did come back spent ${eur(I.rep_value.after)} more in the year on top of a ${eur(I.rep_value.first)} first ticket.`],
    [kpi('Back in 30 days', P0(r30)), kpi('Back in 180 days', P0(r180), null, 'act'), kpi('Spent after visit one', eur(I.rep_value.after), 'by those who returned')],
    'A day-3 to day-30 sequence for every first-time customer (thank-you from their store, sample of a second category, a reason to come back within the month) with a 10% holdout to prove it. This is the core of the replenish journey already built in Audiences.',
    ['Till 2026', 'Till Q4 2025'], 'New = no ticket in Q4 2025 and first 2026 ticket 5 Jan–8 May, so every customer has 180 days of history. Some may have bought before October 2025.',
    h('figure', { class: 'chart' }, h('figcaption', {}, h('b', {}, 'Share of new customers back, by days since first visit')), f1)));
  requestAnimationFrame(() => lineFig(f1, [{ name: 'Back', pts: nc.pts }], { yfmt: P0, xfmt: (x) => 'Day ' + x, ymax: .4, xticks: [[0, 'Day 0'], [42, '42'], [91, '91'], [140, '140'], [182, '182']], marks: [[28, P0(r30) + ' by day 30'], [91, P0(r90) + ' by day 90']], label: 'Cumulative share of new customers who returned' }));

  // 2 christmas cohort
  const rows2 = ['3+ visits', '2 visits', '1 visit', 'Store + e-shop', 'Store only', 'E-shop only', 'Own use, 1 visit', 'Gift sets, 1 visit'].map((k) => ({ k, v: g[k].r, tip: `${n0(g[k].n)} customers, ${eur(g[k].q4)} at Christmas` }));
  const c2 = h('div', {}, h('h4', {}, 'Bought again in 2026 (to 6 Nov), by how they shopped at Christmas 2025'), hb(rows2, P0, (r) => r.v < .45));
  L.append(insBlock(2, 'christmas', `Half of last Christmas’s ${kS(q4.n)} shoppers did not come back in 2026, and gift buyers are the leakiest`,
    [`Between 6 October and 14 December 2025, ${n0(q4.n)} card holders spent ${eurM(q4.net)}. By 6 November 2026 only ${P0(q4.back / q4.n)} had bought again. The split is stark: ${P0(g['3+ visits'].r)} of those who came three times returned, against ${P0(g['1 visit'].r)} of one-visit shoppers, and just ${P0(g['Gift sets, 1 visit'].r)} of one-visit gift-set buyers.`,
     `${kS(I.q4_onevisit_gone.n)} single-visit Christmas shoppers, worth ${eurM(I.q4_onevisit_gone.net)} last December, have not been seen since. E-shop-only shoppers returned at ${P0(g['E-shop only'].r)}, store-only at ${P0(g['Store only'].r)}, and those who used both at ${P0(g['Store + e-shop'].r)}.`],
    null,
    'Treat this December’s gift buyers as a new cohort from day one: capture who they are buying for, hand them an own-use reason to come back in January (sample, spa voucher, double points on a first self-purchase), and get a second December visit from anyone with only one so far.',
    ['Till Q4 2025', 'Till 2026', 'Product catalogue'], 'Gift sets = any “coffret” family line in the Christmas basket. Returns are measured to 6 Nov 2026; the 7–29 Nov 2026 till data is not loaded.', c2));

  // 3 christmas 2026 pacing
  const f3 = fig('tall');
  L.append(insBlock(3, 'pace', `Christmas 2026 is ${pctS(pct(tyN, lyN)).replace('−', 'down ')} so far, and most of the gap is online`,
    [`From 30 November to 14 December, net sales were ${eurM(tyN)} against ${eurM(lyN)} on the same weekdays last year. Stores are ${pctS(st('Stores'))}; the e-shop is ${pctS(st('E-shop'))} (${eurS(pc('ty', 'E-shop').net - pc('ly', 'E-shop').net)} in two weeks). In October the e-shop was only ${pctS(pct(oc('ty', 'E-shop'), oc('ly', 'E-shop')))}, so online has slipped further into peak.`,
     `GA4, a completely separate source, tells the same story: online revenue ${pctS(pct(ga.rev, ga.rev_ly))} from 1 November, with sessions ${pctS(pct(ga.s, ga.s_ly))}. Direct traffic revenue is ${pctS(pct(gach.Direct.rev, gach.Direct.rev_ly))} and organic search ${pctS(pct(gach['Organic Search'].rev, gach['Organic Search'].rev_ly))}, while paid search is flat. Discounts are shallower than last year (stores ${P0(dr('ty', 'Stores'))} of gross vs ${P0(dr('ly', 'Stores'))}, e-shop ${P0(dr('ty', 'E-shop'))} vs ${P0(dr('ly', 'E-shop'))}), which protects margin but costs volume online, where shoppers compare.`],
    [kpi('Stores', pctS(st('Stores')), eurS(pc('ty', 'Stores').net)), kpi('E-shop (till)', pctS(st('E-shop')), eurS(pc('ty', 'E-shop').net), 'act'), kpi('Online (GA4)', pctS(pct(ga.rev, ga.rev_ly)), 'since 1 Nov')],
    'Put the remaining gifting days’ effort online: re-target this year’s e-shop browsers and last year’s e-shop-only gift buyers (they are the least loyal group in finding 2), and check that the shallower online discount is a choice, not an accident of the offer calendar.',
    ['Power BI daily extracts', 'Till Q4 2025', 'GA4'], 'Same weekdays: 30 Nov–14 Dec 2026 vs 1–15 Dec 2025. Net TTC after discounts and returns, gift cards excluded.',
    h('figure', { class: 'chart' }, h('figcaption', {}, h('b', {}, 'Net sales by day'), h('span', { class: 'key' }, h('i', { class: 'k-ty' }), '2026 ', h('i', { class: 'k-ly' }), 'same weekday 2025')), f3)));
  const wd = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  requestAnimationFrame(() => lineFig(f3, [{ name: '2026', pts: I.pace_daily.map((r) => [r.i, r.ty]) }, { name: '2025', dash: 1, color: 'var(--mut)', pts: I.pace_daily.map((r) => [r.i, r.ly]) }],
    { yfmt: eurS, xfmt: (i) => wd[i % 7] + ' ' + new Date(Date.UTC(2026, 10, 30 + i)).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }), xticks: [[0, 'Mon 30 Nov'], [7, 'Mon 7 Dec'], [14, 'Mon 14 Dec']], label: 'Daily net sales December 2026 vs 2025' }));

  // 4 omnichannel
  const rows4 = I.omni_tier.map((r) => ({ k: r.t.replace('Privilege ', ''), v: r.r, tip: n0(r.n) + ' active members' }));
  L.append(insBlock(4, 'omni', `Customers who use both the store and the e-shop are worth ${(both.avg / so.avg).toFixed(1)}× a store-only customer`,
    [`Only ${P0(both.n / (both.n + so.n + om['E-shop only'].n))} of 2026 customers (${kS(both.n)}) bought in both channels, yet they made ${P0(both.net / (both.net + so.net + om['E-shop only'].net))} of card sales: ${eur(both.avg)} each over ${both.visits.toFixed(1)} visits, against ${eur(so.avg)} and ${so.visits.toFixed(1)} for store-only.`,
     `It’s the same in last year’s cohort: ${P0(g['Store + e-shop'].r)} of two-channel Christmas shoppers came back, against ${P0(g['Store only'].r)} for store-only. And it climbs with tier: ${P0(I.omni_tier[0].r)} of Privilege members use both, ${P0(I.omni_tier[2].r)} of Diamonds.`],
    [kpi('Store + e-shop', eur(both.avg), `${both.visits.toFixed(1)} visits`, 'act'), kpi('Store only', eur(so.avg), `${so.visits.toFixed(1)} visits`), kpi('E-shop only', eur(om['E-shop only'].avg), `${om['E-shop only'].visits.toFixed(1)} visits`)],
    'Make the second channel the goal of the first-visit journey: e-shop account and wishlist at the till, click & collect and stock-check in store for online shoppers. Measure channel crossing per store.',
    ['Till 2026', 'Loyalty tiers', 'Till Q4 2025'], 'Association, not proof of cause: heavy buyers naturally touch more channels. A holdout test on a cross-channel nudge would settle how much is causal.',
    h('div', {}, h('h4', {}, 'Share of active members using both channels, by tier'), hb(rows4, P0, (r) => r.k === 'Member'))));

  // 5 gateway category & brand
  const ax = I.gate_axe.map((r) => ({ k: AXENAME[r.k] || r.k, v: r.r, tip: `${n0(r.n)} new customers started here` }));
  const br = I.gate_brand.filter((r) => r.k.length > 2), brRows = [...br.slice(0, 5), ...br.slice(-5)].map((r) => ({ k: tcase(r.k), v: r.r, tip: `${n0(r.n)} new customers started with this brand` }));
  const fra = I.gate_axe.find((r) => r.k === 'ALCOOL'), soin = I.gate_axe.find((r) => r.k === 'SOIN'), nAll = I.gate_axe.reduce((a, r) => a + r.n, 0);
  L.append(insBlock(5, 'gateway', `What a customer buys first predicts whether they come back: skincare starters return ${(soin.r / fra.r).toFixed(1)}× more than fragrance`,
    [`${P0(fra.n / nAll)} of new customers start with fragrance, and only ${P0(fra.r)} of them buy again within six months. Skincare starters return at ${P0(soin.r)}, and those whose first visit includes a spa treatment at ${P0(I.gate_axe[0].r)}. Skincare runs out; a bottle of perfume lasts a year.`,
     `By brand, first purchases of ${tcase(br[0].k)}, ${tcase(br[1].k)} and ${tcase(br[2].k)} bring customers back at ${P0(br[2].r)}–${P0(br[0].r)}; gift-led fragrance houses such as ${tcase(br[br.length - 1].k)} and ${tcase(br[br.length - 2].k)} sit near ${P0(br[br.length - 1].r)}.`],
    null,
    'Give every fragrance-first customer a reason to try skincare: a personalised sample at the till and a skin diagnosis invitation in the day-10 message. Brief brand partners with these return rates: they are a lever in co-op funding talks.',
    ['Till 2026', 'Product catalogue'], 'Main category or brand = largest share of the first ticket. Brands with 5,000+ starters shown.',
    h('div', {}, h('h4', {}, 'Back within 180 days, by first category'), hb(ax, P0, (r) => r.k === 'Fragrance'), h('h4', {}, 'By first brand: top 5 and bottom 5'), hb(brRows, P0, (r) => r.v < .3))));

  // 6 spa
  L.append(insBlock(6, 'spa', `Spa clients spend ${(inst.avg / noinst.avg).toFixed(1)}× more, yet only ${P1(inst.n / (inst.n + noinst.n))} of store customers use the institute`,
    [`${kS(inst.n)} card holders had a treatment in 2026. They spent ${eur(inst.avg)} each across ${inst.visits.toFixed(1)} visits, against ${eur(noinst.avg)} and ${noinst.visits.toFixed(1)} for other store customers. New customers whose first ticket included a treatment came back at ${P0(fi.r)} within six months, the best of any starting point.`,
     `The institute is a retention engine that is barely used: a treatment books the next visit by design.`],
    [kpi('Spa clients spend', eur(inst.avg), `${inst.visits.toFixed(1)} visits a year`, 'act'), kpi('Other store customers', eur(noinst.avg), `${noinst.visits.toFixed(1)} visits`), kpi('New, first visit with a treatment', P0(fi.r), 'back within 180 days')],
    'Offer a 15-minute treatment (or a voucher for one) to skincare buyers and to one-visit Christmas shoppers in stores with an institute. Track the treatment-to-retail conversion per store.',
    ['Till 2026', 'Product catalogue'], 'Spa = Diffusion “Prestations institut”. Spa clients are already more engaged, so part of the gap is selection.', null));

  // 7 quiet VIPs
  const r7 = [{ k: 'VIP & Diamond emails', v: rpk(cg['VIP & Diamond emails']) }, { k: 'SMS', v: rpk(cg.SMS) }, { k: 'Store-offer emails', v: rpk(cg['Store-offer emails']) }, { k: 'Mass emails', v: rpk(cg['Mass emails']) }].map((r) => ({ ...r, tip: '' }));
  L.append(insBlock(7, 'vip', `${n0(qv.q + qd.q)} VIP and Diamond members have gone quiet, worth ${eurM(qv.net + qd.net)} this year`,
    [`Cross the loyalty tiers with the tills: ${n0(qd.q)} Diamond and ${n0(qv.q)} VIP members bought in 2026 but not since before 1 September, and none of them has shopped this December. They spent ${eur(qd.avg)} (Diamond) and ${eur(qv.avg)} (VIP) on average before going silent, about ${Math.round((qd.days + qv.days) / 2 / 30)} months ago. Another ${n0(qd.never + qv.never)} top-tier members have not bought at all in 2026.`,
     `Insider shows what works for them: emails written for VIP and Diamond members earned ${eur(rpk(cg['VIP & Diamond emails']))} per 1,000 delivered in 2026, ${(rpk(cg['VIP & Diamond emails']) / rpk(cg['Mass emails'])).toFixed(1)}× a mass email, with fewer unsubscribes.`],
    [kpi('Diamond, quiet', n0(qd.q), eurS(qd.net) + ' spent in 2026', 'act'), kpi('VIP, quiet', n0(qv.q), eurS(qv.net) + ' spent in 2026', 'act')],
    'A named list per store this week: a call or personal message from the store manager, then a VIP-only email with a private-evening or gift offer before 24 December. These are the most valuable customers you have who are not shopping.',
    ['Loyalty tiers', 'Till 2026', 'Power BI daily extracts', 'Insider'], 'Tier from the Insider profile export of 16 Dec 2026. Revenue per email is Insider-attributed (see finding 9).',
    h('div', {}, h('h4', {}, 'Revenue per 1,000 delivered, 2026 (Insider)'), hb(r7, (v) => eur(v), (r) => r.k.startsWith('VIP')))));

  // 8 stores
  const sr = I.store_rows, top5 = sr.slice(0, 5), bot5 = sr.slice(-5).reverse();
  const f8 = fig();
  L.append(insBlock(8, 'stores', `Some stores keep their Christmas customers, others lose them: a ${Math.round((I.store.p90 - I.store.p10) * 100)}-point gap after allowing for mix`,
    [`For every store we took the customers whose main Christmas 2025 store it was and checked who bought again in 2026, then compared with what that store’s mix of one-, two- and three-visit customers would predict. The best stores beat expectation by up to ${Math.round(I.store.max * 100)} points; the weakest fall ${Math.round(-I.store.min * 100)} points short. The middle 80% spans ${Math.round(I.store.p10 * 100)} to +${Math.round(I.store.p90 * 100)} points.`,
     `If the ${I.store_gap.stores} stores in the bottom quarter only reached the median, ${kS(I.store_gap.cust)} more customers would have come back. Best: ${top5.map((r) => r.st).join(', ')}. Weakest: ${bot5.map((r) => r.st).join(', ')}.`],
    null,
    'Use the top stores as the playbook (what do their teams do after a sale?) and give the bottom quarter a weekly follow-up list of their own one-visit customers. Make “customers back” a store KPI next to sales.',
    ['Till Q4 2025', 'Till 2026', 'Store network'], 'Stores with 500+ Christmas customers (376). Expected rate uses visit mix only; local competition and footfall are not modelled.',
    h('figure', { class: 'chart' }, h('figcaption', {}, h('b', {}, 'Number of stores by return rate vs expected, in points'), h('span', { class: 'key' }, h('i', { style: 'background:var(--acc)' }), 'about the bottom quarter')), f8)));
  requestAnimationFrame(() => colFig(f8, (() => { const m = Object.fromEntries(I.store_hist.map((r) => [r.b, r.n])), b0 = I.store_hist[0].b, b1 = I.store_hist[I.store_hist.length - 1].b, o = []; for (let b = b0; b <= b1; b += 2.5) o.push({ b, n: m[b] || 0 }); return o; })().map((r) => ({ v: r.n, b: r.b, x: r.b % 10 === 0 ? (r.b > 0 ? '+' : r.b < 0 ? '−' : '') + Math.abs(r.b) : '' })), { hl: (r) => r.b < I.store.p25 * 100, tip: (r) => `${r.v} stores at ${r.b >= 0 ? '+' : ''}${r.b} to ${r.b >= -2.5 ? '+' : ''}${r.b + 2.5} pts vs expected`, label: 'Stores by retention versus expected' }));

  // 9 CRM
  const em = I.email_monthly.filter((r) => r.m < '2026-11');
  const r9 = em.map((r) => ({ k: new Date(r.m + '-15').toLocaleDateString('en-GB', { month: 'short' }) + ` · ${(r.dlv / 1e6).toFixed(0)}M sent`, v: r.rev / r.dlv * 1000 }));
  const jan = em[0], sep = em.find((r) => r.m === '2026-09');
  L.append(insBlock(9, 'crm', `Fewer emails made each one earn more, but Insider credits itself with ${(I.attr.ins / I.attr.ga).toFixed(1)}× what GA4 sees`,
    [`Email volume fell from ${(jan.dlv / 1e6).toFixed(0)}M delivered in January to ${(sep.dlv / 1e6).toFixed(0)}M in September, and revenue per 1,000 delivered rose from ${eur(jan.rev / jan.dlv * 1000)} to ${eur(sep.rev / sep.dlv * 1000)}. SMS earns ${eur(rpk(cg.SMS))} per 1,000, ${(rpk(cg.SMS) / rpk(cg['Mass emails'])).toFixed(1)}× a mass email. Email still cost ${kS(I.crm_2026.unsub)} unsubscribes this year.`,
     `On the ${I.attr.n} campaigns we could match, Insider attributes ${eurM(I.attr.ins)} and GA4 last-click ${eurM(I.attr.ga)}. They use different rules (Insider credits tracked purchases, in store too, inside its attribution window after a send; GA4 only the last online click), so neither measures what the message caused. The ${eurM(I.crm_2026.rev)} CRM figure in reports is an attribution claim, not incremental revenue.`],
    null,
    'Keep targeting tight (segment by finding 1, 2 and 7 rather than full-base blasts) and put a 10% holdout on every recurring journey, so CRM is judged on incremental sales from the till, not on Insider attribution.',
    ['Insider', 'GA4'], 'Email months with 5,000+ delivered per campaign. Nov–Dec excluded from the trend because peak season inflates revenue per send.',
    h('div', {}, h('h4', {}, 'Email revenue per 1,000 delivered, 2026 (Insider)'), hb(r9, (v) => eur(v), (r) => r.v > 70))));

  // 10 data gaps
  L.append(insBlock(10, 'gaps', `${kS(I.reach.n)} active customers can’t be reached, and ${n0(I.underrec.n)} big spenders aren’t recognised`,
    [`${n0(I.reach.n)} cards that bought in 2026 (${eurM(I.reach.net)}) appear in neither the customer file nor the Insider profile export, so no campaign can reach them. ${n0(I.underrec.n)} members still at Privilege tier spent €800 or more this year (${eurM(I.underrec.net)}), more than the median VIP (${eur(I.underrec.vip_med)}).`,
     `Insider’s preferred store matches the store a customer actually used most in 2026 for only ${P0(I.pstore[1])} of ${kS(I.pstore[0])} customers, because it was frozen in March. Store lists built on it send a third of customers to the wrong team.`],
    [kpi('Not reachable', kS(I.reach.n), eurS(I.reach.net) + ' in 2026', 'act'), kpi('Under-recognised', n0(I.underrec.n), '€800+ but Privilege tier'), kpi('Preferred store right', P0(I.pstore[1]))],
    'Fix the plumbing before the next season: daily card sync from the tills to Insider, a tier upgrade run on rolling 12-month spend, and preferred store recomputed monthly from tickets (the engine already does this for its store lists).',
    ['Till 2026', 'Customer file', 'Insider profile export', 'Loyalty tiers'], `Staff and professional cards (${n0(I.staff)} cards with 45 or more tickets in 2026) are excluded throughout.`, null));

  $('#in-method').replaceChildren(...[
    ['Tills', `Back-office extracts for 2026 W1–W45 (29 Dec 2025–6 Nov 2026) and Q4 2025 (6 Oct–14 Dec 2025), plus Power BI daily extracts for 30 Nov–14 Dec 2026. ${kS(I.totals.tickets)} tickets in 2026. 7–29 Nov 2026 is not in any file.`],
    ['Sales measure', 'Net TTC after discounts and returns, gift cards excluded. Card tickets only for customer analyses; staff and professional cards (45+ tickets) removed.'],
    ['Customers', `Card number joins the tills to the customer file (RFM, preferred store, 7 Dec), the Insider profile export with loyalty tier (16 Dec) and the all-cards export (17 Dec). Cards are processed inside the warehouse; only aggregates leave it.`],
    ['CRM and web', 'Insider panel exports (email comparison, SMS and WhatsApp analytics, to 14 Dec) and GA4 through Supermetrics (1 Nov–18 Dec vs same weekdays 2025).'],
    ['Value at stake', 'Each line uses one explicit assumption shown next to it. Figures are annualised net sales, not margin, and are not additive with certainty: some customers appear in more than one play.'],
    ['Rebuild', 'tools/make_insights_data.py reads the raw files and writes data/insights.json.'],
  ].map(([a, b]) => h('p', {}, h('b', {}, a + '. '), b)));
}

/* ---------- customer journeys ---------- */
const JX = { f: {}, m: 'n' };
const FLOW = ['axe', 'ch', 'promo', 'seg', 'back'];
const FLOWLAB = { axe: 'What they buy', ch: 'Where', promo: 'Price behaviour', seg: 'Who they are', back: 'Came back?' };
let _jx; const journey = () => _jx || (_jx = J('data/journey.json'));
const PERSONA_NOTE = {
  'Christmas gifters': 'One visit, mostly gift sets: they shop for others once a year.',
  'Deal hunters': 'More than a third of what they spend is discount.',
  'Big-basket regulars': '€400+ over the season and at least two visits.',
  'Omnichannel regulars': 'Buy both in store and on the e-shop.',
  'Brand devotees': 'Seven euros in ten go to one brand, over two visits or more.',
  'Skincare ritualists': 'Skincare is their main category: a product that runs out.',
  'Everyday regulars': 'Several visits, no single strong trait.',
  'One-visit shoppers': 'Came once for themselves and have not been back.'
};
async function initJourneys() {
  const J0 = await journey(); JX.d = J0;
  const C = Object.fromEntries(J0.cols.map((c, i) => [c, i])); JX.C = C;
  JX.val = (r, d) => d === 'back' ? (r[C.back] ? 'Back' : 'Not yet') : J0.values[d][r[C[d]]];
  const add = $('#jx-add');
  add.append(...J0.dims.filter((d) => d !== 'persona').map((d) => { const g = document.createElement('optgroup'); g.label = J0.label[d]; g.append(...J0.values[d].map((v) => new Option(v, d + '|' + v))); return g; }));
  add.addEventListener('change', () => { if (!add.value) return; const [d, v] = add.value.split('|'); JX.f[d] = v; add.value = ''; drawJourneys(); });
  $$('#jx-measure button').forEach((b) => b.addEventListener('click', () => { JX.m = b.dataset.m; $$('#jx-measure button').forEach((x) => x.setAttribute('aria-pressed', x === b)); drawFlow(); }));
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
const pc = (x, dp = 0) => (x * 100).toFixed(dp) + '%';
const times = (x) => x >= 1 ? x.toFixed(1) + '×' : pc(x);
function lever(S, L) {
  const has = (d, k) => JX.f[d] === k || L.some((l) => l.d === d && l.k === k);
  const crm = (JX.crm && JX.crm.crm_years) || [], y = Object.fromEntries(crm.filter((r) => r.y === 2026).map((r) => [r.ch, r]));
  const rpk = (ch) => y[ch] && y[ch].sent ? y[ch].rev / y[ch].sent * 1000 : null;
  const sms = rpk('sms'), em = rpk('email');
  const chLine = sms && em ? (sms > em ? ` SMS earns €${sms.toFixed(0)} per 1,000 messages this year against €${em.toFixed(0)} for email, so lead with SMS where you have the number.` : ` Email earns €${em.toFixed(0)} per 1,000 messages against €${sms.toFixed(0)} for SMS, so email first.`) : '';
  if (has('gift', 'Gift sets')) return 'Remind them before 20 December with the gift sets they bought last year, and put them on the store staff lists: gift buyers decide late and in store.' + chLine;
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
    [`${conc.k} are ${pc(conc.n / A.n)} of customers and ${pc(conc.net / A.net)} of Christmas revenue.`, `Each spent €${conc.avg.toFixed(0)} last season against €${A.avg.toFixed(0)} on average, and ${pc(conc.rate, 1)} are back already (${pc(A.rate, 1)} overall).`, 'Keep them personal and away from blanket discounts.', { persona: conc.k }],
    [`The biggest pool not back yet is ${risk.k.toLowerCase()}: €${(risk.riskNet / 1e6).toFixed(1)}M of last Christmas.`, `${nf.format(risk.n - risk.back)} customers, ${pc(risk.rate, 1)} back so far. ${PERSONA_NOTE[risk.k] || ''}`, lever({}, [{ d: 'persona', k: risk.k }]).split('.')[0] + '.', { persona: risk.k }],
    [`Customers who use both store and e-shop come back ${(omni.rate / so.rate).toFixed(1)}× more than store-only ones.`, `${pc(omni.rate, 1)} against ${pc(so.rate, 1)} in store only and ${pc(eo.rate, 1)} online only. They are only ${pc(omni.n / A.n, 1)} of customers.`, 'Every click-and-collect or e-shop-to-store nudge is worth more than it looks.', { ch: 'Store + e-shop' }],
    [`Deal-driven shoppers come back ${PR['Deal-driven'].rate > PR['Full price'].rate ? 'more' : 'less'} than full-price ones: ${pc(PR['Deal-driven'].rate, 1)} against ${pc(PR['Full price'].rate, 1)}.`, `They are ${pc(PR['Deal-driven'].n / A.n)} of customers and ${pc(PR['Deal-driven'].net / A.net)} of revenue.`, PR['Deal-driven'].rate > PR['Full price'].rate ? 'Discounts are bringing them back; watch the margin they cost.' : 'Discounts bought last Christmas, not loyalty.', { promo: 'Deal-driven' }]];
  $('#jx-brief').replaceChildren(...items.slice(0, 3).map(([t, e, mv, f]) => { const b = h('button', { type: 'button', class: 'bi' }, h('b', {}, t), h('span', {}, e), h('em', {}, mv)); b.addEventListener('click', () => { JX.f = { ...f }; drawJourneys(); $('#jx-flow').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' }); }); return b; }));
  const w = JX.d.window, fmt = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  $('#jx-title').textContent = `${conc.k} carry Christmas; ${risk.k.toLowerCase()} are the money still on the table`;
  $('#jx-lede').textContent = `${nf.format(A.n)} card holders who shopped ${fmt(w.base_from)}–${fmt(w.base_to)} 2025, followed into ${fmt(w.back_from)}–${fmt(w.back_to)} 2026. "Back" means they have bought again in those ${Math.round((new Date(w.back_to) - new Date(w.back_from)) / 864e5) + 1} days, so rates are early and will climb; compare groups with each other, not with a full season.`;
}
function drawJourneys() {
  const rows = JX.d.rows.filter(jmatch), S = stats(rows); JX.rows = rows; JX.S = S;
  const crumbs = Object.entries(JX.f).map(([d, v]) => { const b = h('button', { type: 'button', class: 'crumb', 'aria-label': 'Remove ' + v }, h('small', {}, d === 'back' ? 'Came back' : JX.d.label[d]), v, h('i', { 'aria-hidden': 'true' }, '×')); b.addEventListener('click', () => { delete JX.f[d]; drawJourneys(); }); return b; });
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
  const box = $('#jx-flow'), W = box.clientWidth, H = box.clientHeight; if (!W || !JX.rows) return;
  const rows = JX.rows, C = JX.C, M = JX.m === 'n' ? C.n : C.net25, cols = FLOW, gap = 6, top = 28, nw = Math.min(16, W / 60), RM = 104, colX = (i) => i * (W - nw - RM) / (cols.length - 1);
  const order = (d) => d === 'back' ? ['Back', 'Not yet'] : JX.d.values[d];
  const tot = rows.reduce((a, r) => a + r[M], 0) || 1;
  const nodes = cols.map((d, i) => { const vals = {}; for (const r of rows) { const k = JX.val(r, d); vals[k] = (vals[k] || 0) + r[M]; } const list = order(d).filter((k) => vals[k] > 0); const free = H - top - gap * (list.length - 1); let y = top; return list.map((k) => { const hgt = Math.max(2, vals[k] / tot * free); const n = { d, k, v: vals[k], x: colX(i), y, h: hgt, i }; y += hgt + gap; return n; }); });
  const find = (i, k) => nodes[i].find((n) => n.k === k);
  const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}` });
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
  box.replaceChildren(svg);
}
function drawSide(rows, S) {
  const A = JX.all, side = $('#jx-side');
  if (!S.n) { side.replaceChildren(h('h3', {}, 'No customers'), h('p', {}, 'Nobody matches all of these. Remove a filter.')); return; }
  const L = lifts(rows, S), idx = S.rate / A.rate, name = Object.keys(JX.f).length ? (JX.f.persona || Object.values(JX.f).join(' · ')) : 'All customers';
  const verdict = !Object.keys(JX.f).length ? 'The whole base, for reference.' : idx >= 1.25 ? `Coming back ${idx.toFixed(1)}× faster than average.` : idx <= .8 ? `Coming back at ${pc(idx)} of the average pace.` : 'Coming back at about the average pace.';
  const trait = L.map((l) => h('li', {}, h('b', {}, l.k), ` ${pc(l.sh)} of this group, ${times(l.lift)} the norm`, h('small', {}, JX.d.label[l.d])));
  const ask = h('button', { type: 'button', class: 'ghost' }, 'Ask Claude about this group');
  ask.addEventListener('click', () => { const q = `Tell me about this customer group (${name}): ${nf.format(S.n)} customers, €${Math.round(S.net)} Christmas 2025 spend, ${pc(S.rate, 1)} back so far vs ${pc(A.rate, 1)} overall. Traits: ${L.map((l) => `${l.k} ${times(l.lift)}`).join(', ')}. What should we do this week?`; location.hash = '#ask'; setTimeout(() => { $('#ask-q').value = q; ask_(); }, 50); });
  const toAud = h('a', { class: 'btn', href: '#audiences' }, 'Build the audience');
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

/* ---------- overview ---------- */
async function initOverview() {
  const [ov, pu, cube, med] = await Promise.all([J('data/overview.json'), purchase(), cubeData(), media()]);
  $('#asof').textContent = ov.as_of;
  const M = Object.fromEntries(ov.model.map((r) => [r.k, r.v]));
  const wk = weekTotals(pu), d = pct(wk.ty.net, wk.ly.net);
  const S = wk.tyCh.Stores, S0 = wk.lyCh.Stores, E = wk.tyCh['E-shop'], E0 = wk.lyCh['E-shop'];
  const test = cube.filter((r) => r.r && r.g === 'test').reduce((s, r) => s + r.n, 0);
  const vip = cube.filter((r) => r.r && r.g === 'test' && r.s === 'VIP').reduce((s, r) => s + r.n, 0);
  $('#ov-title').textContent = `Sales ${d < 0 ? 'down' : 'up'} ${Math.abs(d).toFixed(1)}% on last year, ${pct(E.net, E0.net) < pct(S.net, S0.net) ? 'led by the e-shop' : 'led by the stores'}`;
  $('#ov-lede').textContent = `Tickets are up ${pctS(pct(wk.ty.tickets, wk.ly.tickets)).replace('+', '')} but the basket is smaller. ${nf.format(test)} customers who shopped last Christmas are not back yet, ${nf.format(vip)} of them VIPs: they are this week's biggest lever.`;
  const bty = wk.ty.net / wk.ty.tickets, bly = wk.ly.net / wk.ly.tickets;
  $('#ov-kpis').replaceChildren(
    kpi('Net sales W49', eurS(wk.ty.net), [chg(d), ' vs ', eurS(wk.ly.net)]),
    kpi('Stores', eurS(S.net), [chg(pct(S.net, S0.net)), ` · ${S.stores} stores`]),
    kpi('E-shop', eurS(E.net), [chg(pct(E.net, E0.net)), ' vs ', eurS(E0.net)]),
    kpi('Average basket', '€' + bty.toFixed(0), [chg(pct(bty, bly)), ' vs €' + bly.toFixed(0)]),
    kpi('Customers to contact', nS(test), 'not back since last Christmas', 'act'));
  OV.rows = pu.daily; new ResizeObserver(() => drawOverview()).observe($('#ov-chart'));
  const by = {}; for (const r of cube) if (r.r && r.g === 'test') { const o = by[r.a] || (by[r.a] = { n: 0, v: 0, vip: 0 }); o.n += r.n; o.v += r.v; if (r.s === 'VIP') o.vip += r.n; }
  const WHY = { christmas_comeback: 'Bought last Christmas, not back yet', win_back: 'Lapsed, best odds first', replenish: 'Their product is running out now' };
  const mx = Math.max(...Object.values(by).map((o) => o.n));
  $('#ov-plan').replaceChildren(...Object.entries(by).sort((a, b) => b[1].n - a[1].n).map(([k, o]) => h('a', { class: 'prow', href: '#audiences' },
    h('span', {}, h('b', {}, ACT[k] || k), h('small', {}, `${WHY[k] || ''} · ${nS(o.vip)} VIPs`)),
    h('span', { class: 'ptrack' }, h('span', { class: 'pbar', style: `width:${o.n / mx * 100}%` })), h('span', { class: 'pv' }, nS(o.n)))));
  const mediaOn = med.daily.length || med.crm.length;
  const L = [
    ['purchase', 'Sales', 'live', 'Live', `${nS(M.transactions)} tickets from back-office and daily extracts.`],
    ['audiences', 'Audiences', 'live', 'Live', `${nS(M.customers_crm)} CRM customers. Insider by file upload until the API is authorised.`],
    ['product', 'Product', 'live', 'Live', `${nS(M.variants)} variants from tills. Beauty PIM feed to connect.`],
    ['web', 'Website (GA4)', 'live', 'Connected', 'Google Analytics 4 through Supermetrics: traffic, channels, brands, CRM clicks. Refreshes live.'],
    ['media', 'Media & CRM results', mediaOn ? 'live' : 'part', mediaOn ? 'Live' : 'Waiting for files', mediaOn ? (med.crm.length ? `${nf.format(med.crm.length)} Insider campaigns loaded. Meta and Google Ads still to come.` : 'Meta and Google Ads from your exports.') : 'Meta, Google Ads and Insider exports. Nothing dropped yet.'],
    ['intel', 'Market watch', 'part', 'Build up', 'Competitor prices, promotions and emails, filled by you.'],
    ['ask', 'Ask', 'live', 'Live', 'Questions answered by Claude from all of the above.']];
  $('#ov-layers').replaceChildren(...L.map(([id, t, c, s, p]) => h('a', { class: 'layer', href: '#' + id }, h('div', { class: 'row' }, h('b', {}, t), h('span', { class: 'pill ' + c }, s)), h('p', {}, p))));
  $('#ov-gap').textContent = 'Data gap: January to November 2026 tills are not loaded. Until they are, a customer who bought in that period can look like they never came back, and rebuy dates are rough. Upload the 2026 weekly back-office extracts to close it.';
  $('#ov-cov tbody').replaceChildren(...ov.coverage.map((r) => h('tr', {}, td(r.kind), td(r.file), td(r.d0), td(r.d1), td(n0(r.tickets), 'n'), td(n0(r.lines), 'n'))));
}
const OV = {};
const svgEl = (t, a) => { const e = document.createElementNS('http://www.w3.org/2000/svg', t); for (const k in a) e.setAttribute(k, a[k]); return e; };
const addD = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
function drawOverview() {
  const box = $('#ov-chart'), W = box.clientWidth, H = box.clientHeight; if (!W || !OV.rows) return;
  const all = Object.fromEntries(OV.rows.map((r) => [r.d, r])), ty = OV.rows.filter((r) => r.d >= '2026-01-01');
  const rows = ty.map((r) => ({ d: r.d, net: r.net, ly: (all[addD(r.d, -364)] || {}).net }));
  const m = { l: 52, r: 12, t: 22, b: 30 }, iw = W - m.l - m.r, ih = H - m.t - m.b;
  const max = Math.max(...rows.map((r) => Math.max(r.net, r.ly || 0))) * 1.1, bw = iw / rows.length, Y = (v) => m.t + ih - v / max * ih;
  const svg = svgEl('svg', { role: 'img', 'aria-label': 'Daily net sales 2026 against the same weekday in 2025', viewBox: `0 0 ${W} ${H}` });
  for (const f of [0, .5, 1]) { const y = Y(max * f); svg.append(svgEl('line', { x1: m.l, x2: W - m.r, y1: y, y2: y, stroke: 'var(--line)' })); const t = svgEl('text', { x: m.l - 8, y: y + 4, 'text-anchor': 'end' }); t.textContent = eurS(max * f); svg.append(t); }
  const wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  rows.forEach((r, i) => {
    const x = m.l + i * bw, rc = svgEl('rect', { x: x + bw * .16, y: Y(r.net), width: Math.max(1, bw * .68), height: m.t + ih - Y(r.net), rx: 3, fill: 'var(--pl)' });
    rc.addEventListener('pointermove', (e) => showTip(e, `${r.d}: ${eur(r.net)}${r.ly ? ' · LY ' + eur(r.ly) + ' (' + pctS(pct(r.net, r.ly)) + ')' : ''}`)); rc.addEventListener('pointerleave', hideTip);
    svg.append(rc);
    const t = svgEl('text', { x: x + bw / 2, y: H - 8, 'text-anchor': 'middle' }); t.textContent = (bw > 70 ? wd[new Date(r.d + 'T12:00:00Z').getUTCDay()] + ' ' : '') + +r.d.slice(8); svg.append(t);
    if (bw > 56 && m.t + ih - Y(r.net) > 30) { const v = svgEl('text', { x: x + bw / 2, y: Y(r.net) + 18, 'text-anchor': 'middle', class: 'lab' }); v.textContent = eurS(r.net); svg.append(v); }
  });
  const pts = rows.map((r, i) => r.ly ? `${m.l + i * bw + bw / 2},${Y(r.ly)}` : null).filter(Boolean);
  if (pts.length > 1) svg.append(svgEl('polyline', { points: pts.join(' '), fill: 'none', stroke: 'var(--mut)', 'stroke-width': 2, 'stroke-dasharray': '5 4' }));
  rows.forEach((r, i) => { if (r.ly) svg.append(svgEl('circle', { cx: m.l + i * bw + bw / 2, cy: Y(r.ly), r: 3, fill: 'var(--bg)', stroke: 'var(--mut)', 'stroke-width': 2 })); });
  box.replaceChildren(svg);
}
let _pu, _cube, _st, _prod;
const purchase = () => _pu || (_pu = J('data/purchase.json'));
const cubeData = () => _cube || (_cube = J('data/audience_cube.json'));
const storeCube = () => _st || (_st = J('data/audience_stores.json'));
const products = () => _prod || (_prod = J('data/products.json'));
let _med; const media = () => _med || (_med = J('data/media.json').catch(() => ({ daily: [], campaigns: [], files: [], crm: [], crm_years: [], crm_monthly: [] })));
function weekTotals(pu) {
  const t = { ly: { net: 0, tickets: 0, disc: 0, gross: 0 }, ty: { net: 0, tickets: 0, disc: 0, gross: 0 }, lyCh: {}, tyCh: {} };
  for (const r of pu.week_cmp) { const k = r.wk.endsWith('2025') ? 'ly' : 'ty'; for (const f of ['net', 'tickets', 'disc', 'gross']) t[k][f] += r[f]; t[k + 'Ch'][r.ch] = r; }
  return t;
}

/* ---------- product ---------- */
const PR = { page: 0, rows: [], per: 50 };
async function initProduct() {
  const [ov, rules] = await Promise.all([J('data/overview.json'), J('data/usage_rules.json')]);
  const M = Object.fromEntries(ov.model.map((r) => [r.k, r.v]));
  $('#pr-kpis').replaceChildren(kpi('Variants resolved', nS(M.variants)), kpi('With a rebuy clock', nS(M.variants_clock), 'size parsed from the product name'), kpi('Source', 'Till names', 'until the PIM feed is connected'));
  PR.rules = rules;
  drawRules();
  const all = await products();
  const axes = [...new Set(all.map((r) => r.x).filter(Boolean))].sort();
  $('#pr-axe').append(...axes.map((a) => new Option(a, a)));
  const run = () => { PR.page = 0; filterProducts(); };
  $('#pr-q').addEventListener('input', run); $('#pr-axe').addEventListener('change', run); $('#pr-clock').addEventListener('change', run);
  $('#pr-prev').addEventListener('click', () => { if (PR.page > 0) { PR.page--; drawProducts(); } });
  $('#pr-next').addEventListener('click', () => { if ((PR.page + 1) * PR.per < PR.rows.length) { PR.page++; drawProducts(); } });
  filterProducts();
}
const ruleKey = (r) => (r.axe + '__' + (r.famille || 'ALL')).replace(/[^A-Za-z0-9_]/g, '_');
function drawRules() {
  const ov = PR.overrides || {};
  $('#pr-rules tbody').replaceChildren(...PR.rules.map((r) => {
    const k = ruleKey(r), cur = ov[k];
    const inp = h('input', { type: 'number', min: '1', max: '730', step: '1', inputmode: 'numeric', placeholder: 'days', 'aria-label': 'Override days for ' + (r.famille || r.axe), value: cur ? cur.days : null, style: 'width:7em' });
    const btn = h('button', { type: 'button', class: 'ghost', disabled: !cap.db }, 'Save');
    btn.addEventListener('click', () => saveOverride(k, r, inp.value));
    return h('tr', {}, td(r.axe), td(r.famille || 'All'), td(r.days_per_unit_size ?? '—', 'n'), td(r.min_days ?? '—', 'n'), td(r.max_days ?? '—', 'n'), td(r.fixed_days ?? '—', 'n'), h('td', {}, h('div', { class: 'row' }, inp, btn)));
  }));
  $('#pr-rules-msg').textContent = cap.db ? 'Saved overrides are fixed days per unit for the whole family.' : 'Sign in to save overrides.';
}
async function saveOverride(k, r, val) {
  const msg = $('#pr-rules-msg');
  if (!cap.db) return;
  try {
    if (!val) { await cap.db.collection('usage_overrides').doc(k).delete(); msg.textContent = 'Override removed.'; return; }
    const d = Math.round(+val); if (!(d >= 1 && d <= 730)) { msg.textContent = 'Use a number of days from 1 to 730.'; return; }
    await cap.db.collection('usage_overrides').doc(k).set({ axe: r.axe, famille: r.famille || null, days: d, at: new Date().toISOString() });
    msg.textContent = `Saved: ${r.famille || r.axe} = ${d} days. Applied on the next engine run.`;
  } catch (e) { msg.textContent = 'Could not save: ' + (e.message || e.code || e); }
}
async function filterProducts() {
  const all = await products(); const q = $('#pr-q').value.trim().toUpperCase(), ax = $('#pr-axe').value, cl = $('#pr-clock').value;
  PR.rows = all.filter((r) => (!q || (r.d || '').includes(q) || (r.b || '').includes(q)) && (!ax || r.x === ax) && (!cl || (cl === 'set' ? r.s : cl === '1' ? r.ud != null : r.ud == null)));
  drawProducts();
}
function drawProducts() {
  const s = PR.page * PR.per, rows = PR.rows.slice(s, s + PR.per);
  $('#pr-count').textContent = `${nf.format(PR.rows.length)} products`;
  $('#pr-page').textContent = PR.rows.length ? `${s + 1}–${s + rows.length}` : '';
  $('#pr-tbl tbody').replaceChildren(...rows.map((r) => h('tr', {}, td(r.d), td(r.b), td([r.x, r.f && r.f !== r.x ? ' · ' + r.f : ''].join('')), td(r.sz ? r.sz + ' ' + r.su : '—', 'n'), td(r.ud ?? '—', 'n'), td(n0(r.units), 'n'), td(n0(r.net), 'n'))));
}

/* ---------- audiences ---------- */
const ACT = { christmas_comeback: 'Christmas comeback', replenish: 'Replenish', win_back: 'Win back' };
const AU = { a: new Set(), s: new Set(), c: new Set(), b: '', x: '', reach: true };
async function initAudiences() {
  const [cube, base] = await Promise.all([cubeData(), J('data/baseline.json')]);
  const segs = [...new Set(cube.map((r) => r.s))].sort((a, b) => (a === '(none)') - (b === '(none)') || a.localeCompare(b));
  const mk = (box, set, items) => $(box).replaceChildren(...items.map(([v, l]) => { const b = h('button', { type: 'button', 'aria-pressed': 'false' }, l); b.addEventListener('click', () => { set.has(v) ? set.delete(v) : set.add(v); b.setAttribute('aria-pressed', set.has(v)); drawAudience(); }); return b; }));
  mk('#au-a', AU.a, Object.entries(ACT)); mk('#au-s', AU.s, segs.map((s) => [s, s === '(none)' ? 'Not in CRM' : s[0] + s.slice(1).toLowerCase()])); mk('#au-c', AU.c, [['store', 'Store'], ['e-shop', 'E-shop']]);
  const brands = [...new Set(cube.map((r) => r.b))].sort(); $('#au-b').append(...brands.map((b) => new Option(b, b)));
  const axes = [...new Set(cube.map((r) => r.x))].sort(); $('#au-x').append(...axes.map((b) => new Option(b, b)));
  $('#au-b').addEventListener('change', (e) => { AU.b = e.target.value; drawAudience(); });
  $('#au-x').addEventListener('change', (e) => { AU.x = e.target.value; drawAudience(); });
  $('#au-reach').addEventListener('change', (e) => { AU.reach = e.target.checked; drawAudience(); });
  $('#au-reset').addEventListener('click', () => { for (const s of [AU.a, AU.s, AU.c]) s.clear(); AU.b = AU.x = ''; $('#au-b').value = $('#au-x').value = ''; $$('.chips button').forEach((b) => b.setAttribute('aria-pressed', 'false')); drawAudience(); });
  $('#au-save').addEventListener('click', saveAudience); $('#au-dl').addEventListener('click', downloadAudience);
  bars($('#au-base'), base.filter((r) => r.n > 1000).map((r) => ({ s: r.s === '(none)' ? 'Not in CRM' : r.s, r: r.r * 100 })), 's', 'r', (v) => v.toFixed(1) + '%');
  drawAudience(); listAudiences();
}
const match = (r) => (!AU.a.size || AU.a.has(r.a)) && (!AU.s.size || AU.s.has(r.s)) && (!AU.c.size || AU.c.has(r.c)) && (!AU.b || r.b === AU.b) && (!AU.x || r.x === AU.x);
function audienceStats(cube) {
  const rows = cube.filter(match); const S = { test: 0, hold: 0, unreach: 0, value: 0, prio: 0, seg: {}, br: {} };
  for (const r of rows) {
    if (!r.r) { S.unreach += r.n; if (AU.reach) continue; }
    if (r.g === 'test') { S.test += r.n; S.value += r.v; S.prio += r.p; S.seg[r.s] = (S.seg[r.s] || 0) + r.n; S.br[r.b] = (S.br[r.b] || 0) + r.n; } else S.hold += r.n;
  }
  return S;
}
async function drawAudience() {
  const cube = await cubeData(); const S = audienceStats(cube); AU.last = S;
  $('#au-kpis').replaceChildren(kpi('To contact', n0(S.test), 'test group', 'act'), kpi('Holdout', n0(S.hold), 'kept back, not contacted'), kpi('Not reachable', n0(S.unreach), 'not in the Insider file'), kpi('Last-Christmas spend', eurS(S.value), 'of those to contact'));
  bars($('#au-seg'), Object.entries(S.seg).map(([s, n]) => ({ s: s === '(none)' ? 'Not in CRM' : s, n })).sort((a, b) => b.n - a.n), 's', 'n', n0);
  bars($('#au-br'), Object.entries(S.br).map(([s, n]) => ({ s, n })).sort((a, b) => b.n - a.n).slice(0, 10), 's', 'n', n0);
  const st = await storeCube(); const by = {};
  for (const r of st) if (r.g === 'test' && (!AU.a.size || AU.a.has(r.a)) && (!AU.s.size || AU.s.has(r.s)) && (!AU.c.size || AU.c.has('store'))) { const o = by[r.st] || (by[r.st] = { n: 0, p: 0 }); o.n += r.n; o.p += r.p; }
  const top = Object.entries(by).sort((a, b) => b[1].p - a[1].p).slice(0, 12);
  $('#au-st tbody').replaceChildren(...top.map(([k, o]) => h('tr', {}, td(k), td(n0(o.n), 'n'), td(n0(o.p), 'n'))));
  if (AU.b || AU.x) $('#au-st tbody').append(h('tr', {}, h('td', { colspan: 3, class: 'muted sm' }, 'Store counts ignore the brand and category filters.')));
}
const filtersText = () => [AU.a.size ? [...AU.a].map((a) => ACT[a]).join(', ') : 'All actions', AU.s.size ? [...AU.s].join(', ') : 'all segments', AU.c.size ? [...AU.c].join(', ') : 'all channels', AU.b || 'all brands', AU.x || 'all categories', AU.reach ? 'reachable only' : 'incl. unreachable'].join(' · ');
async function saveAudience() {
  const msg = $('#au-msg'), name = $('#au-name').value.trim();
  if (!cap.db) { msg.textContent = 'Sign in to request exports.'; return; }
  if (!name) { msg.textContent = 'Give the audience a name first.'; $('#au-name').focus(); return; }
  const S = AU.last; if (!S || !S.test) { msg.textContent = 'This audience is empty.'; return; }
  const id = 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  try {
    await cap.db.collection('audiences').doc(id).set({ name, filters: { actions: [...AU.a], segments: [...AU.s], channels: [...AU.c], brand: AU.b || null, category: AU.x || null, reachable_only: AU.reach }, summary: filtersText(), to_contact: S.test, holdout: S.hold, status: 'requested', at: new Date().toISOString(), tenant: 'mrn' });
    msg.textContent = `Requested “${name}”. The engine builds the Insider file, holdout list and store lists on its next run.`; $('#au-name').value = '';
  } catch (e) { msg.textContent = 'Could not save: ' + (e.message || e.code || e); }
}
function listAudiences() {
  const tb = $('#au-saved tbody');
  if (!cap.db) { tb.replaceChildren(h('tr', {}, h('td', { colspan: 6, class: 'muted' }, 'Sign in to see requested audiences.'))); return; }
  tb.replaceChildren(h('tr', {}, h('td', { colspan: 6, class: 'muted' }, 'Loading…')));
  const t = setTimeout(() => tb.replaceChildren(h('tr', {}, h('td', { colspan: 6, class: 'muted' }, 'Could not load requests. Reload to try again.'))), 10000);
  cap.db.collection('audiences').onSnapshot((snap) => {
    clearTimeout(t);
    const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.at || '').localeCompare(a.at || ''));
    if (!rows.length) { tb.replaceChildren(h('tr', {}, h('td', { colspan: 6, class: 'muted' }, 'No audiences requested yet. Build one above and press Request export.'))); return; }
    tb.replaceChildren(...rows.map((r) => {
      const del = h('button', { type: 'button', class: 'del', 'aria-label': 'Delete ' + r.name }, 'Delete');
      del.addEventListener('click', () => cap.db.collection('audiences').doc(r.id).delete().catch(() => { }));
      return h('tr', {}, td(r.name), td(r.summary || ''), td(n0(r.to_contact), 'n'), h('td', {}, h('span', { class: 'pill ' + (r.status === 'ready' ? 'live' : 'req') }, r.status === 'ready' ? 'Ready' : 'Requested')), td((r.at || '').slice(0, 16).replace('T', ' ')), h('td', {}, del));
    }));
  }, () => { clearTimeout(t); tb.replaceChildren(h('tr', {}, h('td', { colspan: 6, class: 'muted' }, 'Could not load requests.'))); });
}
async function downloadAudience() {
  const msg = $('#au-msg'), S = AU.last; if (!S) return;
  const lines = [['filters', filtersText()], ['to_contact', S.test], ['holdout', S.hold], ['not_reachable', S.unreach], ['last_christmas_spend_eur', Math.round(S.value)], [], ['segment', 'to_contact'], ...Object.entries(S.seg), [], ['brand', 'to_contact'], ...Object.entries(S.br).sort((a, b) => b[1] - a[1])];
  const csv = lines.map((l) => l.map((x) => /[",\n]/.test(String(x)) ? '"' + String(x).replace(/"/g, '""') + '"' : x).join(',')).join('\n');
  if (!cap.dl) { msg.textContent = 'Downloads are not available here.'; return; }
  try { await cap.dl.save({ filename: 'audience_summary.csv', data: csv }); } catch (e) { msg.textContent = 'Download was not saved.'; }
}

/* ---------- purchase ---------- */
async function initPurchase() {
  const pu = await purchase(); const w = weekTotals(pu);
  const bly = w.ly.net / w.ly.tickets, bty = w.ty.net / w.ty.tickets, dly = -w.ly.disc / w.ly.gross * 100, dty = -w.ty.disc / w.ty.gross * 100;
  const s25 = w.lyCh.Stores, s26 = w.tyCh.Stores, e25 = w.lyCh['E-shop'], e26 = w.tyCh['E-shop'];
  $('#pu-title').textContent = `Stores ${pctS(pct(s26.net, s25.net))}, e-shop ${pctS(pct(e26.net, e25.net))}`;
  $('#pu-kpis').replaceChildren(
    kpi('Net sales', eurS(w.ty.net), [chg(pct(w.ty.net, w.ly.net)), ' vs ', eurS(w.ly.net)]),
    kpi('Stores', eurS(s26.net), [chg(pct(s26.net, s25.net)), ` · ${s26.stores} vs ${s25.stores} stores`]),
    kpi('E-shop', eurS(e26.net), [chg(pct(e26.net, e25.net)), ' vs ', eurS(e25.net)]),
    kpi('Tickets', nS(w.ty.tickets), [chg(pct(w.ty.tickets, w.ly.tickets)), ' vs ', nS(w.ly.tickets)]),
    kpi('Average basket', '€' + bty.toFixed(2), [chg(pct(bty, bly)), ' vs €' + bly.toFixed(2)]),
    kpi('Discount rate', dty.toFixed(1) + '%', [h('span', { class: dty <= dly ? 'up' : 'down' }, (dty - dly > 0 ? '+' : '−') + Math.abs(dty - dly).toFixed(1) + ' pts'), ' of gross']));
  const win = (y) => { $$('#pu-win button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.w === y)); PU.year = y; drawDaily(); };
  $$('#pu-win button').forEach((b) => b.addEventListener('click', () => win(b.dataset.w)));
  PU.daily = pu.daily; PU.year = '2026';
  new ResizeObserver(() => drawDaily()).observe($('#pu-daily'));
  $('#pu-axe tbody').replaceChildren(...pu.axe_cmp.map((r) => h('tr', {}, td(r.axe), td(eurS(r.ly), 'n'), td(eurS(r.ty), 'n'), h('td', { class: 'n' }, chg(pct(r.ty, r.ly))))));
  $('#pu-br tbody').replaceChildren(...pu.brand_cmp.map((r) => h('tr', {}, td(r.brand), td(eurS(r.ly), 'n'), td(eurS(r.ty), 'n'), h('td', { class: 'n' }, chg(pct(r.ty, r.ly))), td(r.ty_gross ? (-r.ty_disc / r.ty_gross * 100).toFixed(0) + '%' : '—', 'n'))));
  $('#pu-pr tbody').replaceChildren(...pu.promos.map((r) => h('tr', {}, td(r.name), td(n0(r.tickets), 'n'), td(eurS(-r.disc), 'n'))));
  $('#pu-prod tbody').replaceChildren(...pu.products.map((r) => h('tr', {}, td(r.p), td(r.b), td(n0(r.units), 'n'), td(eurS(r.net), 'n'))));
  const stores = pu.store_cmp.filter((r) => r.st !== 1050);
  const drawSt = () => { const q = $('#pu-sq').value.trim(); $('#pu-st tbody').replaceChildren(...stores.filter((r) => !q || String(r.st).includes(q)).map((r) => h('tr', {}, td(r.st), td(eurS(r.ly), 'n'), td(eurS(r.ty), 'n'), h('td', { class: 'n' }, r.ly && r.ty ? chg(pct(r.ty, r.ly)) : (r.ty ? 'new' : 'closed')), td(n0(r.ty_tickets), 'n')))); };
  $('#pu-sq').addEventListener('input', drawSt); drawSt();
}
const PU = {};
function drawDaily() {
  const box = $('#pu-daily'); if (!PU.daily) return;
  const rows = PU.daily.filter((r) => r.d.startsWith(PU.year)); const W = box.clientWidth, H = box.clientHeight;
  if (!W) return;
  const m = { l: 46, r: 8, t: 10, b: 26 }, iw = W - m.l - m.r, ih = H - m.t - m.b;
  const max = Math.max(...rows.map((r) => r.net)) * 1.08, bw = iw / rows.length;
  const ns = 'http://www.w3.org/2000/svg', S = (t, a) => { const e = document.createElementNS(ns, t); for (const k in a) e.setAttribute(k, a[k]); return e; };
  const svg = S('svg', { role: 'img', 'aria-label': 'Daily net sales ' + PU.year, viewBox: `0 0 ${W} ${H}` });
  for (const f of [0, .5, 1]) { const y = m.t + ih - ih * f; svg.append(S('line', { x1: m.l, x2: W - m.r, y1: y, y2: y, stroke: 'var(--line)' })); const t = S('text', { x: m.l - 6, y: y + 4, 'text-anchor': 'end' }); t.textContent = eurS(max * f); svg.append(t); }
  const step = Math.ceil(rows.length / Math.max(2, Math.floor(iw / 60)));
  rows.forEach((r, i) => {
    const bh = r.net / max * ih, x = m.l + i * bw;
    const rect = S('rect', { x: x + bw * .12, y: m.t + ih - bh, width: Math.max(1, bw * .76), height: bh, rx: 2, fill: 'var(--pl)' });
    rect.addEventListener('pointermove', (e) => showTip(e, `${r.d}: ${eur(r.net)} · ${n0(r.tickets)} tickets`)); rect.addEventListener('pointerleave', hideTip);
    svg.append(rect);
    if (i % step === 0) { const t = S('text', { x: x + bw / 2, y: H - 8, 'text-anchor': 'middle' }); t.textContent = r.d.slice(8) + '/' + r.d.slice(5, 7); svg.append(t); }
  });
  box.replaceChildren(svg);
}

/* ---------- website (GA4 via Supermetrics) ---------- */
const SM = 'Supermetrics Marketing Analytics', CHGRP = 'c_sessioncustomchannelgroup_7817555240';
let _web; const web = () => _web || (_web = J('data/web.json').catch(() => null));
const WE = { bs: 'v' };
const fdate = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const cvr = (tx, s) => s ? (tx / s * 100).toFixed(2) + '%' : '—';
async function initWeb() {
  const W = await web();
  if (!W) { $('#we-title').textContent = 'No website data yet'; $('#we-lede').textContent = 'Run tools/make_web_data.py, or connect Supermetrics and refresh.'; return; }
  WE.W = W; drawWeb();
  new ResizeObserver(() => drawWebChart()).observe($('#we-chart'));
  $$('#we-bs button').forEach((b) => b.addEventListener('click', () => { WE.bs = b.dataset.s; $$('#we-bs button').forEach((x) => x.setAttribute('aria-pressed', x === b)); drawBrands(); }));
  $('#we-fresh').textContent = `Snapshot pulled from GA4 through Supermetrics, data to ${fdate(W.as_of)} ${W.as_of.slice(0, 4)}.`;
  try { WE.mcp = await claude.use('mcp'); } catch { WE.mcp = null; }
  if (WE.mcp) { const b = $('#we-refresh'); b.hidden = false; b.addEventListener('click', refreshWeb); }
}
function drawWeb() {
  const W = WE.W, d = W.daily, S = (k) => d.reduce((a, r) => a + (r[k] || 0), 0);
  const T = { s: S('s'), tx: S('tx'), rev: S('rev'), atc: S('atc') }, L = { s: S('s_ly'), tx: S('tx_ly'), rev: S('rev_ly'), atc: S('atc_ly') };
  const dr = pct(T.rev, L.rev), last = d[d.length - 1].d;
  $('#we-kick').textContent = `Website · Google Analytics 4 · ${fdate(d[0].d)} – ${fdate(last)} ${last.slice(0, 4)}`;
  const dS = pct(T.s, L.s), dC = pct(T.tx / T.s, L.tx / L.s), dA = pct(T.rev / T.tx, L.rev / L.tx), lead = [['traffic', dS], ['conversion', dC], ['basket', dA]].sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0][0];
  $('#we-title').textContent = `Online sales are ${dr < 0 ? 'down' : 'up'} ${Math.abs(dr).toFixed(0)}% this season, ` + (lead === 'traffic' ? `driven by ${dS < 0 ? 'fewer' : 'more'} visits, not conversion` : lead === 'conversion' ? `driven by ${dC < 0 ? 'weaker' : 'stronger'} conversion` : `driven by a ${dA < 0 ? 'smaller' : 'bigger'} basket`);
  const ch = [...W.channels].filter((c) => c.rev_ly != null).sort((a, b) => (a.rev - a.rev_ly) - (b.rev - b.rev_ly));
  const worst = ch.slice(0, 3).map((c) => `${c.ch} ${eurS(c.rev - c.rev_ly)}`).join(', ');
  $('#we-lede').textContent = `${eurS(T.rev)} of e-shop revenue from ${nS(T.s)} sessions, against ${eurS(L.rev)} on the same weekdays of 2025. Conversion was ${cvr(T.tx, T.s)} (${cvr(L.tx, L.s)} last year) and the average order €${(T.rev / T.tx).toFixed(0)} (€${(L.rev / L.tx).toFixed(0)}). Biggest gaps: ${worst}.`;
  $('#we-kpis').replaceChildren(
    kpi('Online revenue', eurS(T.rev), [chg(dr), ' vs ', eurS(L.rev)], 'act'), kpi('Sessions', nS(T.s), [chg(pct(T.s, L.s)), ' vs ', nS(L.s)]),
    kpi('Orders', nS(T.tx), [chg(pct(T.tx, L.tx)), ' vs ', nS(L.tx)]), kpi('Conversion', cvr(T.tx, T.s), 'LY ' + cvr(L.tx, L.s)),
    kpi('Average order', '€' + (T.rev / T.tx).toFixed(0), [chg(pct(T.rev / T.tx, L.rev / L.tx)), ' vs €' + (L.rev / L.tx).toFixed(0)]));
  const ph = (a, b) => { const r = d.filter((x) => x.d >= a && x.d <= b); if (!r.length) return null; const t = r.reduce((o, x) => o + x.rev, 0), l = r.reduce((o, x) => o + (x.rev_ly || 0), 0); return pct(t, l); };
  const last6 = d.slice(-6), l6 = ph(last6[0].d, last);
  $('#we-phase').textContent = `The trend turned in the last six days: ${pctS(l6)} on last year from ${fdate(last6[0].d)} to ${fdate(last)}, after ${pctS(ph(d[0].d, addD(last6[0].d, -1)))} over the season before it. The last-order dates for Christmas delivery are the window to protect.`;
  $('#we-ch tbody').replaceChildren(...[...W.channels].sort((a, b) => b.rev - a.rev).map((c) => h('tr', {}, td(c.ch), td(nS(c.s), 'n'), h('td', { class: 'n' }, chg(pct(c.s, c.s_ly))), td(cvr(c.tx, c.s), 'n'), td(c.s_ly ? cvr(c.tx_ly, c.s_ly) : '—', 'n'), td(eurS(c.rev), 'n'), h('td', { class: 'n' }, chg(pct(c.rev, c.rev_ly))), h('td', { class: 'n' }, h('span', { class: c.rev_ly == null ? '' : c.rev >= c.rev_ly ? 'up' : 'down' }, c.rev_ly == null ? '—' : (c.rev >= c.rev_ly ? '+' : '') + eurS(c.rev - c.rev_ly))))));
  drawBrands(); drawWebCRM(); drawWebChart();
  const sm = (k) => (r) => r[k];
  $('#we-dev tbody').replaceChildren(...W.devices.map((r) => h('tr', {}, td(`${r.dev[0].toUpperCase() + r.dev.slice(1)}, ${r.vis}`), td(nS(r.s), 'n'), td(r.s ? (r.atc / r.s * 100).toFixed(1) + '%' : '—', 'n'), td(cvr(r.tx, r.s), 'n'), td(eurS(r.rev), 'n'))));
  $('#we-city tbody').replaceChildren(...W.cities.slice(0, 15).map((r) => h('tr', {}, td(r.city), td(nS(r.s), 'n'), td(cvr(r.tx, r.s), 'n'), td(eurS(r.rev), 'n'))));
  const mo = Object.fromEntries(W.monthly.map((r) => [r.m, r])), MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  $('#we-mo tbody').replaceChildren(...[...W.monthly].reverse().map((r) => { const ly = mo[(+r.m.slice(0, 4) - 1) + r.m.slice(4)], dm = r.m === last.slice(0, 7) ? d.filter((x) => x.d.startsWith(r.m)) : null, part = dm && dm.length ? { t: dm.reduce((a, x) => a + x.rev, 0), l: dm.reduce((a, x) => a + (x.rev_ly || 0), 0) } : null; return h('tr', {}, td(MN[+r.m.slice(5) - 1] + ' ' + r.m.slice(0, 4) + (r.m === last.slice(0, 7) ? ' (to ' + +last.slice(8) + ')' : '')), td(nS(r.s), 'n'), td(nS(r.u), 'n'), td(nS(r.tx), 'n'), td(cvr(r.tx, r.s), 'n'), td(eurS(r.rev), 'n'), h('td', { class: 'n' }, part ? chg(pct(part.t, part.l)) : ly ? chg(pct(r.rev, ly.rev)) : '—')); }));
  const co = W.channels.reduce((a, c) => ({ t: a.t + (c.co || 0), l: a.l + (c.co_ly || 0) }), { t: 0, l: 0 });
  $('#we-track').textContent = `Tracking check: GA4 counts ${pctS(pct(co.t, co.l))} checkouts on last year while orders moved only ${pctS(pct(T.tx, L.tx))}. The begin_checkout event changed during 2026, so checkout-based funnels are not comparable year on year; use add-to-cart and orders. Some brands are also logged under two spellings (for example "YVES SAINT LAURENT" and "Yves Saint Laurent"); the app merges them.`;
}
function drawWebChart() {
  const box = $('#we-chart'), W = box.clientWidth, H = box.clientHeight; if (!W || !WE.W) return;
  const rows = WE.W.daily, m = { l: 56, r: 12, t: 16, b: 30 }, iw = W - m.l - m.r, ih = H - m.t - m.b;
  const max = Math.max(...rows.map((r) => Math.max(r.rev, r.rev_ly || 0))) * 1.1, bw = iw / rows.length, Y = (v) => m.t + ih - v / max * ih;
  const svg = svgEl('svg', { role: 'img', 'aria-label': 'Daily online revenue 2026 against the same weekday in 2025', viewBox: `0 0 ${W} ${H}` });
  for (const f of [0, .5, 1]) { const y = Y(max * f); svg.append(svgEl('line', { x1: m.l, x2: W - m.r, y1: y, y2: y, stroke: 'var(--line)' })); const t = svgEl('text', { x: m.l - 8, y: y + 4, 'text-anchor': 'end' }); t.textContent = eurS(max * f); svg.append(t); }
  const step = Math.ceil(rows.length / Math.max(2, Math.floor(iw / 56)));
  rows.forEach((r, i) => {
    const x = m.l + i * bw, rc = svgEl('rect', { x: x + bw * .14, y: Y(r.rev), width: Math.max(1, bw * .72), height: m.t + ih - Y(r.rev), rx: 2, fill: 'var(--pl)' });
    rc.addEventListener('pointermove', (e) => showTip(e, `${fdate(r.d)}: ${eur(r.rev)} · ${nf.format(r.tx)} orders · ${nS(r.s)} sessions${r.rev_ly ? ' · LY ' + eur(r.rev_ly) + ' (' + pctS(pct(r.rev, r.rev_ly)) + ')' : ''}`)); rc.addEventListener('pointerleave', hideTip);
    svg.append(rc);
    if (i % step === 0) { const t = svgEl('text', { x: x + bw / 2, y: H - 8, 'text-anchor': 'middle' }); t.textContent = fdate(r.d); svg.append(t); }
  });
  const pts = rows.map((r, i) => r.rev_ly ? `${m.l + i * bw + bw / 2},${Y(r.rev_ly)}` : null).filter(Boolean);
  if (pts.length > 1) svg.append(svgEl('polyline', { points: pts.join(' '), fill: 'none', stroke: 'var(--mut)', 'stroke-width': 2, 'stroke-dasharray': '5 4', 'pointer-events': 'none' }));
  box.replaceChildren(svg);
}
function drawBrands() {
  const B = WE.W.brands.filter((r) => r.v >= 20000), k = WE.bs;
  const rpk = (r) => r.v ? r.rev / r.v * 1000 : 0, med = [...B].map(rpk).sort((a, b) => a - b)[B.length >> 1];
  const key = { v: (r) => r.v, gap: (r) => r.v * Math.max(0, med - rpk(r)), drop: (r) => r.v_ly ? r.v_ly - r.v : -1e12 }[k];
  const rows = [...B].sort((a, b) => key(b) - key(a)).slice(0, 40);
  $('#we-bnote').textContent = k === 'gap' ? `Brands with many product views but online revenue per 1,000 views below the median (€${med.toFixed(0)}). People research these online; push them in store and in CRM with the product they looked at.` : k === 'drop' ? 'Brands that lost the most product views on last year. Fewer views usually means less traffic sent to them, not weaker interest in store.' : `${WE.W.window.ty.map(fdate).join(' – ')}, against the same weekdays of 2025. Brands below 20,000 views are left out. Product views fell more than sessions, so part of the drop may be tracking of view_item, not interest.`;
  $('#we-br tbody').replaceChildren(...rows.map((r) => h('tr', {}, td(r.b), td(nS(r.v), 'n'), h('td', { class: 'n' }, r.v_ly ? chg(pct(r.v, r.v_ly)) : '—'), td(n0(r.u), 'n'), td(eurS(r.rev), 'n'), h('td', { class: 'n' }, r.rev_ly ? chg(pct(r.rev, r.rev_ly)) : '—'), td('€' + rpk(r).toFixed(0), 'n'))));
}
function drawWebCRM() {
  const C = WE.W.campaigns, j = C.filter((c) => c.ins_rev != null && c.ins_rev > 0), g = j.reduce((a, c) => a + c.rev, 0), i = j.reduce((a, c) => a + c.ins_rev, 0);
  const crm = WE.W.channels.find((c) => c.ch === 'CRM') || WE.crm0; WE.crm0 = crm; const stale = C.filter((c) => c.stale).sort((a, b) => b.s - a.s);
  $('#we-crmnote').textContent = `GA4 gives an order to the last click before it, online only. Insider counts orders after any click within its window, and includes store purchases where the card is known. The two will never match, but the ratio tells you which campaigns live on store sales and which only on the e-shop. ${j.length} of the top ${C.length} Insider campaigns in GA4 could be matched by name.`;
  $('#we-crmkpis').replaceChildren(!crm ? null : kpi('CRM channel in GA4', eurS(crm.rev), [chg(pct(crm.rev, crm.rev_ly)), ' vs ', eurS(crm.rev_ly)]), !crm ? null : kpi('CRM conversion', cvr(crm.tx, crm.s), 'LY ' + cvr(crm.tx_ly, crm.s_ly)),
    kpi('Matched campaigns, GA4', eurS(g), j.length + ' campaigns'), kpi('Same campaigns, Insider', eurS(i), (i / g).toFixed(1) + '× what GA4 sees', 'act'),
    stale.length ? kpi('Old links still bringing traffic', nS(stale.reduce((a, c) => a + c.s, 0)), stale[0].name.slice(0, 22) + '…') : null);
  const rows = [...C].sort((a, b) => b.rev - a.rev).slice(0, 60);
  $('#we-crm tbody').replaceChildren(...rows.map((c) => h('tr', {}, h('td', { class: 'cn' }, c.name, c.stale ? h('span', { class: 'flag' }, 'old link') : null, h('small', {}, [{ email: 'Email', sms: 'SMS', push: 'Push', trigger: 'Automation' }[c.ch], c.ins_d ? 'sent ' + fdate(c.ins_d) : null].filter(Boolean).join(' · '))),
    td(nS(c.s), 'n'), td(n0(c.tx), 'n'), td(eurS(c.rev), 'n'), td(c.ins_rev != null ? eurS(c.ins_rev) : '—', 'n'), td(c.ins_rev && c.rev ? (c.ins_rev / c.rev).toFixed(1) + '×' : '—', 'n'))));
}
/* live refresh through the viewer's Supermetrics connector */
function smRows(payload) {
  const p = payload && (payload.data || payload), d = p && (p.data !== undefined ? p.data : p);
  if (Array.isArray(d)) { const [hd, ...rs] = d; return rs.map((r) => Object.fromEntries(hd.map((k, i) => [k, r[i]]))); }
  if (typeof d !== 'string') return null;
  const lines = d.split('\n'), m = lines[0].match(/\{(.+)\}:/); if (!m) return null;
  const hd = m[1].split(','), split = (s) => { const o = []; let cur = '', q = false; for (const ch of s) { if (ch === '"') q = !q; else if (ch === ',' && !q) { o.push(cur); cur = ''; } else cur += ch; } o.push(cur); return o; };
  return lines.slice(1).filter((l) => l.trim()).map((l) => Object.fromEntries(split(l.trim()).map((v, i) => [hd[i], v])));
}
async function smQuery(fields, start, end) {
  const srv = await WE.mcp.server(SM);
  let r = await srv.data_query({ ds_id: 'GAWA', ds_accounts: WE.W.property, fields, date_range_type: 'custom', start_date: start, end_date: end, settings: { ROUND_METRICS_TO: 0 }, compress: true, max_rows: 1000 });
  for (let n = 0; n < 8; n++) { const st = r && (r.data || r).status; if (st === 'completed' || !(r.data || r).schedule_id) break; r = await srv.get_async_query_results({ schedule_id: (r.data || r).schedule_id, compress: true }); }
  const rows = smRows(r); if (!rows) throw new Error('unexpected reply'); return rows;
}
async function refreshWeb() {
  const b = $('#we-refresh'), st = $('#we-state'); b.disabled = true; st.className = 'pill part'; st.textContent = 'Refreshing…';
  try {
    const end = addD(new Date().toISOString().slice(0, 10), -1), start = WE.W.window.ty[0], lys = addD(start, -364), lye = addD(end, -364);
    const f = 'date,sessions,addToCarts,transactions,purchaseRevenue', fc = CHGRP + ',sessions,addToCarts,checkouts,transactions,purchaseRevenue';
    const [ty, ly, cty, cly] = await Promise.all([smQuery(f, start, end), smQuery(f, lys, lye), smQuery(fc, start, end), smQuery(fc, lys, lye)]);
    const L = Object.fromEntries(ly.map((r) => [r.date, r])), x = (v) => v == null || v === '' || v === 'null' ? 0 : +v;
    WE.W.daily = ty.map((r) => { const l = L[addD(r.date, -364)] || {}; return { d: r.date, s: x(r.sessions), s_ly: x(l.sessions), atc: x(r.addToCarts), atc_ly: x(l.addToCarts), tx: x(r.transactions), tx_ly: x(l.transactions), rev: x(r.purchaseRevenue), rev_ly: x(l.purchaseRevenue) }; }).sort((a, b) => a.d < b.d ? -1 : 1);
    const CL = Object.fromEntries(cly.map((r) => [String(r[CHGRP]).trim(), r]));
    WE.W.channels = cty.map((r) => { const k = String(r[CHGRP]).trim(), l = CL[k]; return { ch: k, s: x(r.sessions), s_ly: l ? x(l.sessions) : null, atc: x(r.addToCarts), atc_ly: l ? x(l.addToCarts) : null, co: x(r.checkouts), co_ly: l ? x(l.checkouts) : null, tx: x(r.transactions), tx_ly: l ? x(l.transactions) : null, rev: x(r.purchaseRevenue), rev_ly: l ? x(l.purchaseRevenue) : null }; }).filter((c) => c.s > 100);
    WE.W.as_of = end; drawWeb();
    st.className = 'pill live'; st.textContent = 'Live'; $('#we-fresh').textContent = `Daily figures and channels refreshed from GA4 just now, to ${fdate(end)}. Brands, CRM, devices and cities are from the snapshot.`;
  } catch (e) {
    st.className = 'pill off'; st.textContent = 'Snapshot';
    $('#we-fresh').textContent = e && (e.code === 'server_not_connected' || e.code === 'not_granted') ? 'Supermetrics is not connected for you here, so this stays on the snapshot.' : 'Could not refresh from GA4 just now (' + ((e && (e.code || e.message)) || 'error') + '). Showing the snapshot.';
  } finally { b.disabled = false; }
}

/* ---------- media ---------- */
const PLAT = { meta: 'Meta Ads', google_ads: 'Google Ads', ga4: 'GA4' };
const CHN = { email: 'Email', sms: 'SMS', whatsapp: 'WhatsApp' }, CHC = { email: 'var(--pl)', sms: 'var(--acc)', whatsapp: 'light-dark(#2f7d6d,#6fcab6)' };
const CONN = [
  ['Insider email, SMS, WhatsApp', 'Analytics exports from the Insider panel', 'crm', 'Insider Analytics keys (connector built)'],
  ['Insider audiences', 'Segment CSV upload, holdout left out', 'out', 'Insider UCD key (connector built)'],
  ['Meta Ads', 'Ads Manager export, daily by campaign', 'meta', 'Meta Marketing API, system user token'],
  ['Google Ads', 'Campaign report, segmented by day', 'google_ads', 'Google Ads API, developer token'],
  ['Google Analytics 4', 'Supermetrics connector (live), see Website page', 'ga4c', 'GA4 Data API or free BigQuery export']];
const STEPS = [
  ['Meta Ads', 'Ads Manager, Campaigns tab, Breakdown by time: Day, then Export table data.', 'Campaign name, Amount spent, Impressions, Link clicks, Purchases, Purchases conversion value'],
  ['Google Ads', 'Campaigns, Segment by time: Day, then Download.', 'Campaign, Cost, Impr., Clicks, Conversions, Conv. value, Currency code'],
  ['GA4', 'Reports, Acquisition, Traffic acquisition, add Date as a secondary dimension, then Download CSV.', 'Session source / medium, Sessions, Key events, Total revenue']];
const ME = { page: 0, per: 50 };
async function initMedia() {
  const M = await media();
  const has = { meta: 0, google_ads: 0, ga4: 0 }; for (const r of M.daily) has[r.p] = 1;
  $('#me-conn tbody').replaceChildren(...CONN.map(([s, r, k, api]) => { const on = k === 'out' || k === 'ga4c' || (k === 'crm' ? M.crm.length : has[k]); return h('tr', {}, td(s), td(r), h('td', {}, h('span', { class: 'pill ' + (on ? 'live' : 'off') }, k === 'out' ? 'Files ready' : k === 'ga4c' ? 'Connected' : on ? 'Loaded' : 'No file yet')), td(api)); }));
  if (M.crm && M.crm.length) initCRM(M);
  const ads = M.daily.filter((r) => r.p !== 'ga4'), T = ads.reduce((a, r) => ({ s: a.s + (r.spend || 0), c: a.c + (r.clk || 0), v: a.v + (r.rev || 0), n: a.n + (r.conv || 0) }), { s: 0, c: 0, v: 0, n: 0 });
  const ses = M.daily.filter((r) => r.p === 'ga4').reduce((a, r) => a + (r.ses || 0), 0);
  if (!M.daily.length) {
    if (!M.crm.length) $('#me-title').textContent = 'No media files yet';
    $('#me-kpis').hidden = true; $('#me-empty').hidden = false;
    $('#me-steps').replaceChildren(...STEPS.map(([t, w, c]) => h('li', {}, h('b', {}, t), h('p', {}, w), h('small', {}, 'Columns: ' + c))));
    return;
  }
  $('#me-kpis').replaceChildren(kpi('Ad spend', eurS(T.s), T.c ? 'CPC €' + (T.s / T.c).toFixed(2) : null), kpi('Ad revenue', eurS(T.v), T.s ? 'ROAS ' + (T.v / T.s).toFixed(2) : null, 'act'),
    kpi('Conversions', nS(T.n)), kpi('Web sessions', ses ? nS(ses) : '—', 'GA4'));
  if (ads.length) {
    $('#me-chartbox').hidden = false; const by = {}; for (const r of ads) by[r.d] = (by[r.d] || 0) + (r.spend || 0);
    PU.media = Object.entries(by).sort().map(([d, net]) => ({ d, net }));
    $('#me-key').textContent = [...new Set(ads.map((r) => PLAT[r.p] || r.p))].join(' + ');
    new ResizeObserver(() => drawSpend()).observe($('#me-fig'));
  }
  if (M.campaigns.length) {
    $('#me-tables').hidden = false;
    const ps = [...new Set(M.campaigns.map((r) => r.p))]; $('#me-p').append(...ps.map((p) => new Option(PLAT[p] || p, p)));
    const draw = () => { const p = $('#me-p').value; $('#me-tbl tbody').replaceChildren(...M.campaigns.filter((r) => !p || r.p === p).map((r) => h('tr', {}, td(r.campaign), td(PLAT[r.p] || r.p), td(r.p === 'ga4' ? '—' : eur(r.spend), 'n'), td(n0(r.clk), 'n'), td(r.spend && r.clk ? '€' + (r.spend / r.clk).toFixed(2) : '—', 'n'), td(n0(r.conv), 'n'), td(eur(r.rev), 'n'), td(r.spend && r.rev ? (r.rev / r.spend).toFixed(1) : r.ses ? nS(r.ses) + ' sessions' : '—', 'n')))); };
    $('#me-p').addEventListener('change', draw); draw();
  }
}
function initCRM(M) {
  $('#me-crmbox').hidden = false;
  const rows = M.crm, last = rows.reduce((a, r) => r.d > a ? r.d : a, ''), cut = '2025' + last.slice(4);
  const sum = (f) => rows.filter(f).reduce((a, r) => ({ rev: a.rev + (r.rev || 0), sent: a.sent + (r.sent || 0), conv: a.conv + (r.conv || 0), n: a.n + 1 }), { rev: 0, sent: 0, conv: 0, n: 0 });
  const ty = (ch) => sum((r) => r.d >= '2026' && (!ch || r.ch === ch)), ly = (ch) => sum((r) => r.d < '2026' && r.d <= cut && (!ch || r.ch === ch));
  const T = ty(), L = ly(), dd = pct(T.rev, L.rev);
  const dl = `${+last.slice(8)} ${new Date(last + 'T12:00:00Z').toLocaleString('en-GB', { month: 'short', timeZone: 'UTC' })}`;
  $('#me-title').textContent = `Insider CRM drove ${eurS(T.rev)} this year, ${dd >= 0 ? 'up' : 'down'} ${Math.abs(dd).toFixed(0)}% on 2025`;
  $('#me-lede').textContent = `Email, SMS and WhatsApp campaigns from 1 January to ${dl} 2026, against the same dates in 2025. Revenue and orders are Insider's own attribution. 2025 was Insider's ramp-up year, so part of the growth is more sending.`;
  const ch = (k) => { const a = ty(k), b = ly(k); return kpi(CHN[k], eurS(a.rev), b.rev ? [chg(pct(a.rev, b.rev)), ` · ${nf.format(a.n)} sends`] : `${nf.format(a.n)} sends, new this year`); };
  $('#me-crmkpis').replaceChildren(kpi('CRM revenue 2026', eurS(T.rev), [chg(dd), ' vs ', eurS(L.rev)], 'act'), ch('email'), ch('sms'), ch('whatsapp'),
    kpi('Revenue per 1,000 sent', '€' + (T.rev / T.sent * 1000).toFixed(0), [chg(pct(T.rev / T.sent, L.rev / L.sent)), ' vs €' + (L.rev / L.sent * 1000).toFixed(0)]));
  $('#me-crmkey').replaceChildren(...Object.keys(CHN).map((k) => h('span', {}, h('i', { class: 'k-' + k }), CHN[k])), h('span', {}, h('i', { class: 'k-ly' }), '2025 total'));
  ME.monthly = M.crm_monthly; new ResizeObserver(() => drawCRM()).observe($('#me-crmfig'));
  $('#me-crmnote').textContent = `Insider counts an order for a channel when the customer clicked that message first, so channels can overlap and the totals do not add up to till sales. ${nf.format(M.crm_tests || 0)} test sends and sends under 100 people are left out.`;
  ME.rows = rows;
  const run = () => { ME.page = 0; drawCampaigns(); };
  for (const id of ['#me-cq', '#me-cch', '#me-cy', '#me-cs']) $(id).addEventListener(id === '#me-cq' ? 'input' : 'change', run);
  $('#me-cprev').addEventListener('click', () => { if (ME.page > 0) { ME.page--; drawCampaigns(); } });
  $('#me-cnext').addEventListener('click', () => { if ((ME.page + 1) * ME.per < ME.list.length) { ME.page++; drawCampaigns(); } });
  drawCampaigns();
}
function drawCampaigns() {
  const q = $('#me-cq').value.trim().toLowerCase(), c = $('#me-cch').value, y = $('#me-cy').value, so = $('#me-cs').value;
  const rpk = (r) => r.sent ? (r.rev || 0) / r.sent * 1000 : 0, ctr = (r) => (r.dlv || r.sent) ? (r.clk || 0) / (r.dlv || r.sent) : 0;
  ME.list = ME.rows.filter((r) => (!c || r.ch === c) && (!y || r.d.startsWith(y)) && (!q || ((r.name || '') + ' ' + (r.subject || '')).toLowerCase().includes(q)));
  const key = { d: (r) => r.d, rev: (r) => r.rev || 0, rpk: (r) => r.sent >= 5000 ? rpk(r) : -1, ctr: (r) => r.sent >= 5000 ? ctr(r) : -1 }[so];
  ME.list.sort((a, b) => key(b) > key(a) ? 1 : key(b) < key(a) ? -1 : 0);
  const s = ME.page * ME.per, page = ME.list.slice(s, s + ME.per), rate = (a, b) => a != null && b ? (a / b * 100).toFixed(1) + '%' : '—';
  const tot = ME.list.reduce((a, r) => a + (r.rev || 0), 0);
  $('#me-ccount').textContent = `${nf.format(ME.list.length)} campaigns · ${eurS(tot)} revenue${so === 'rpk' || so === 'ctr' ? ' · ranked among sends of 5,000 or more' : ''}`;
  $('#me-cpage').textContent = ME.list.length ? `${s + 1}–${s + page.length}` : '';
  $('#me-crm tbody').replaceChildren(...page.map((r) => h('tr', {}, h('td', { class: 'cn' }, r.name || r.id, h('small', {}, [CHN[r.ch] || r.ch, new Date(r.d + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }), r.subject].filter(Boolean).join(' · '))),
    td(n0(r.sent), 'n'), td(r.ch === 'sms' ? '—' : rate(r.opens, r.dlv || r.sent), 'n'), td(rate(r.clk, r.dlv || r.sent), 'n'), td(n0(r.conv), 'n'), td(eur(r.rev), 'n'), td(r.sent ? '€' + rpk(r).toFixed(1) : '—', 'n'))));
}
function drawCRM() {
  const box = $('#me-crmfig'), W = box.clientWidth, H = box.clientHeight; if (!W || !ME.monthly) return;
  const by = {}; for (const r of ME.monthly) { const y = r.m.slice(0, 4), mo = r.m.slice(5); const o = by[mo] || (by[mo] = { ty: {}, ly: 0 }); if (y === '2026') o.ty[r.ch] = (o.ty[r.ch] || 0) + (r.rev || 0); else o.ly += r.rev || 0; }
  const months = Object.keys(by).sort(), tot = (o) => Object.values(o.ty).reduce((a, b) => a + b, 0);
  const max = Math.max(...months.map((m) => Math.max(tot(by[m]), by[m].ly)), 1) * 1.1, m = { l: 52, r: 8, t: 10, b: 26 }, iw = W - m.l - m.r, ih = H - m.t - m.b, bw = iw / months.length, Y = (v) => m.t + ih - v / max * ih;
  const svg = svgEl('svg', { role: 'img', 'aria-label': 'CRM revenue by month and channel, 2026 against 2025', viewBox: `0 0 ${W} ${H}` });
  for (const f of [0, .5, 1]) { const y = Y(max * f); svg.append(svgEl('line', { x1: m.l, x2: W - m.r, y1: y, y2: y, stroke: 'var(--line)' })); const t = svgEl('text', { x: m.l - 8, y: y + 4, 'text-anchor': 'end' }); t.textContent = eurS(max * f); svg.append(t); }
  const MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  months.forEach((mo, i) => {
    let acc = 0; const x = m.l + i * bw, o = by[mo];
    for (const ch of ['email', 'sms', 'whatsapp']) { const v = o.ty[ch] || 0; if (!v) continue; const r = svgEl('rect', { x: x + bw * .18, y: Y(acc + v), width: Math.max(1, bw * .64), height: Y(acc) - Y(acc + v), fill: CHC[ch] }); acc += v; svg.append(r); }
    const hit = svgEl('rect', { x, y: m.t, width: bw, height: ih, fill: 'transparent' });
    hit.addEventListener('pointermove', (e) => showTip(e, `${MN[+mo - 1]} 2026: ${eurS(tot(o))} (email ${eurS(o.ty.email || 0)}, SMS ${eurS(o.ty.sms || 0)}, WhatsApp ${eurS(o.ty.whatsapp || 0)}) · 2025 ${eurS(o.ly)}`)); hit.addEventListener('pointerleave', hideTip);
    svg.append(hit);
    const t = svgEl('text', { x: x + bw / 2, y: H - 8, 'text-anchor': 'middle' }); t.textContent = bw > 34 ? MN[+mo - 1] : MN[+mo - 1][0]; svg.append(t);
  });
  const pts = months.map((mo, i) => by[mo].ly ? `${m.l + i * bw + bw / 2},${Y(by[mo].ly)}` : null).filter(Boolean);
  if (pts.length > 1) svg.append(svgEl('polyline', { points: pts.join(' '), fill: 'none', stroke: 'var(--mut)', 'stroke-width': 2, 'stroke-dasharray': '5 4', 'pointer-events': 'none' }));
  box.replaceChildren(svg);
}
function drawSpend() {
  const box = $('#me-fig'), rows = PU.media || [], W = box.clientWidth, H = box.clientHeight; if (!W || !rows.length) return;
  const max = Math.max(...rows.map((r) => r.net), 1) * 1.1, m = { l: 52, r: 8, t: 10, b: 26 }, iw = W - m.l - m.r, ih = H - m.t - m.b, bw = iw / rows.length;
  const svg = svgEl('svg', { role: 'img', 'aria-label': 'Daily ad spend', viewBox: `0 0 ${W} ${H}` });
  for (const f of [0, .5, 1]) { const y = m.t + ih - ih * f; svg.append(svgEl('line', { x1: m.l, x2: W - m.r, y1: y, y2: y, stroke: 'var(--line)' })); const t = svgEl('text', { x: m.l - 8, y: y + 4, 'text-anchor': 'end' }); t.textContent = eurS(max * f); svg.append(t); }
  const step = Math.ceil(rows.length / Math.max(2, Math.floor(iw / 60)));
  rows.forEach((r, i) => { const bh = r.net / max * ih, x = m.l + i * bw; const rc = svgEl('rect', { x: x + bw * .14, y: m.t + ih - bh, width: Math.max(1, bw * .72), height: bh, rx: 2, fill: 'var(--pl)' }); rc.addEventListener('pointermove', (e) => showTip(e, `${r.d}: ${eur(r.net)}`)); rc.addEventListener('pointerleave', hideTip); svg.append(rc); if (i % step === 0) { const t = svgEl('text', { x: x + bw / 2, y: H - 8, 'text-anchor': 'middle' }); t.textContent = r.d.slice(8) + '/' + r.d.slice(5, 7); svg.append(t); } });
  box.replaceChildren(svg);
}

/* ---------- external intelligence ---------- */
const KB = { rows: [] };
const TYPE = { price: 'Price', promo: 'Promotion', email: 'Email campaign', subject: 'Subject line' };
function initIntel() {
  $('#f-date').value = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  const calc = () => { const r = +$('#f-reg').value, p = +$('#f-promo').value; if (r > 0 && p > 0 && p <= r) $('#f-disc').value = ((1 - p / r) * 100).toFixed(1); };
  $('#f-reg').addEventListener('input', calc); $('#f-promo').addEventListener('input', calc);
  $('#in-form').addEventListener('submit', saveKB);
  $('#in-q').addEventListener('input', drawKB); $('#in-type').addEventListener('change', drawKB);
  if (cap.db) subscribeKB(); else { $('#in-empty').textContent = 'Sign in to read and add observations.'; $('#f-save').disabled = true; }
  drawKB();
}
function subscribeKB() {
  if (KB.sub) return; KB.sub = 1;
  const t = setTimeout(() => { $('#in-empty').textContent = 'Could not load the knowledge base. Reload to try again.'; }, 10000);
  cap.db.collection('kb').onSnapshot((snap) => { clearTimeout(t); KB.loaded = 1; KB.rows = snap.docs.map((d) => ({ id: d.id, ...d.data() })); drawKB(); }, () => { clearTimeout(t); $('#in-empty').textContent = 'Could not load the knowledge base.'; });
}
async function saveKB(e) {
  e.preventDefault(); const msg = $('#f-msg');
  if (!cap.db) { msg.textContent = 'Sign in to save.'; return; }
  const v = (id) => $(id).value.trim(), nv = (id) => $(id).value === '' ? null : +$(id).value;
  const url = v('#f-url'); if (url && !/^https:\/\//.test(url)) { msg.textContent = 'The source link must start with https://'; return; }
  const doc = { type: v('#f-type'), date: v('#f-date'), retailer: v('#f-ret'), brand: v('#f-brand') || null, product: v('#f-prod') || null, regular: nv('#f-reg'), promo: nv('#f-promo'), discount: nv('#f-disc'), mechanic: v('#f-mech') || null, channel: v('#f-ch') || null, subject: v('#f-subj') || null, url: url || null, note: v('#f-note') || null, at: new Date().toISOString() };
  if (!doc.retailer || !doc.date) { msg.textContent = 'Retailer and date are needed.'; return; }
  $('#f-save').disabled = true;
  try { await cap.db.collection('kb').doc('k' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)).set(doc); msg.textContent = 'Saved.'; for (const id of ['#f-brand', '#f-prod', '#f-reg', '#f-promo', '#f-disc', '#f-subj', '#f-url', '#f-note']) $(id).value = ''; }
  catch (err) { msg.textContent = 'Could not save: ' + (err.message || err.code || err); } finally { $('#f-save').disabled = false; }
}
async function drawKB() {
  const q = $('#in-q').value.trim().toLowerCase(), ty = $('#in-type').value;
  const rows = KB.rows.filter((r) => (!ty || r.type === ty) && (!q || [r.retailer, r.brand, r.product, r.subject, r.mechanic, r.note].join(' ').toLowerCase().includes(q))).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  $('#in-tbl tbody').replaceChildren(...rows.map((r) => {
    const del = h('button', { type: 'button', class: 'del', 'aria-label': 'Delete observation' }, 'Delete'); del.addEventListener('click', () => cap.db && cap.db.collection('kb').doc(r.id).delete().catch(() => { }));
    const link = r.url && /^https:\/\//.test(r.url) ? h('a', { href: r.url, target: '_blank', rel: 'noopener' }, 'source') : null;
    return h('tr', {}, td(r.date || ''), td(TYPE[r.type] || r.type || ''), td(r.retailer || ''), h('td', {}, [r.brand, r.product].filter(Boolean).join(' · '), link ? [' ', link] : null), td(r.promo != null ? '€' + r.promo : r.regular != null ? '€' + r.regular : '—', 'n'), td(r.discount != null ? r.discount + '%' : '—', 'n'), td(r.subject || r.mechanic || ''), h('td', {}, del));
  }));
  $('#in-empty').textContent = cap.db && KB.loaded && !KB.rows.length ? 'Nothing here yet. Add your first observation with the form above: a competitor price, a promotion, an email or a subject line.' : '';
  const ret = {}; for (const r of KB.rows) if (r.discount != null && r.retailer) { const o = ret[r.retailer] || (ret[r.retailer] = { s: 0, n: 0 }); o.s += r.discount; o.n++; }
  const types = {}; for (const r of KB.rows) types[r.type] = (types[r.type] || 0) + 1;
  $('#in-kpis').replaceChildren(kpi('Observations', n0(KB.rows.length)), kpi('Retailers tracked', n0(new Set(KB.rows.map((r) => r.retailer)).size)), kpi('Promotions', n0(types.promo || 0)), kpi('Subject lines', n0(types.subject || 0)));
  const pu = await purchase(); const w = weekTotals(pu);
  bars($('#in-depth'), Object.entries(ret).map(([k, o]) => ({ k, d: o.s / o.n })).sort((a, b) => b.d - a.d), 'k', 'd', (v) => v.toFixed(1) + '%', { k: 'Marionnaud W49', d: -w.ty.disc / w.ty.gross * 100 });
}

/* ---------- ask ---------- */
function initAsk() {
  $$('#ask-sug button').forEach((b) => b.addEventListener('click', () => { $('#ask-q').value = b.textContent; ask(); }));
  $('#ask-form').addEventListener('submit', (e) => { e.preventDefault(); ask(); });
  if (!cap.sample) { $('#ask-out').textContent = 'Asking Claude is not available in this view.'; }
  if (cap.db) subscribeKB();
}
let askCtl;
const ask_ = () => ask();
async function ask() {
  const q = $('#ask-q').value.trim(), out = $('#ask-out'); if (!q) return;
  if (!cap.sample) { out.textContent = 'Asking Claude is not available in this view.'; return; }
  askCtl && askCtl.abort(); askCtl = new AbortController(); out.textContent = 'Thinking…'; $('#ask-go').disabled = true;
  const pu = await purchase(); const ov = await J('data/overview.json');
  const tools = [
    { name: 'sales_week', description: 'W49 2026 (30 Nov-6 Dec) vs W49 2025 (1-7 Dec) totals by channel, by category (axe) and top 30 brands, plus top promotions and products this week. Amounts in EUR TTC.', execute: () => ({ by_channel: pu.week_cmp, by_axe: pu.axe_cmp, by_brand: pu.brand_cmp, promotions: pu.promos, top_products: pu.products }) },
    { name: 'store_sales', description: 'Net sales per store code, W49 2025 vs W49 2026, with tickets. Store 1050 is the e-shop.', execute: () => pu.store_cmp.slice(0, 400) },
    { name: 'audience', description: 'Count customers the engine recommends contacting. Filters: actions (christmas_comeback, replenish, win_back), segments (VIP, LOYAL, REGULAR, ONE-OFFS, NEW, LAPSED, INACTIVE, (none)), channel (store, e-shop), brand (upper case). Returns to_contact, holdout, not_reachable, spend and breakdowns.', inputSchema: { type: 'object', properties: { actions: { type: 'array', items: { type: 'string' } }, segments: { type: 'array', items: { type: 'string' } }, channel: { type: 'string' }, brand: { type: 'string' } } },
      execute: async (i) => { const cube = await cubeData(); const f = cube.filter((r) => (!i.actions || !i.actions.length || i.actions.includes(r.a)) && (!i.segments || !i.segments.length || i.segments.includes(r.s)) && (!i.channel || r.c === i.channel) && (!i.brand || r.b === String(i.brand).toUpperCase())); const o = { to_contact: 0, holdout: 0, not_reachable: 0, spend: 0, by_segment: {}, by_brand: {}, by_action: {} }; for (const r of f) { if (!r.r) { o.not_reachable += r.n; continue; } if (r.g !== 'test') { o.holdout += r.n; continue; } o.to_contact += r.n; o.spend += r.v; o.by_segment[r.s] = (o.by_segment[r.s] || 0) + r.n; o.by_brand[r.b] = (o.by_brand[r.b] || 0) + r.n; o.by_action[r.a] = (o.by_action[r.a] || 0) + r.n; } o.spend = Math.round(o.spend); o.by_brand = Object.fromEntries(Object.entries(o.by_brand).sort((a, b) => b[1] - a[1]).slice(0, 15)); return o; } },
    { name: 'segment_baseline', description: 'Share of last-Christmas shoppers per CRM segment already back in December 2026.', execute: () => J('data/baseline.json') },
    { name: 'search_products', description: 'Search the product catalogue. Optional query (text in name or brand), axe (ALCOOL, SOIN, MAQUILLAGE, CAPILLAIRE...), max_days (replenishment clock at most). Returns up to 40 products: d name, b brand, x axe, f family, sz size, ud usage days, units, net EUR.', inputSchema: { type: 'object', properties: { query: { type: 'string' }, axe: { type: 'string' }, max_days: { type: 'number' } } },
      execute: async (i) => { const all = await products(); const q = (i.query || '').toUpperCase(); return all.filter((r) => (!q || (r.d || '').includes(q) || (r.b || '').includes(q)) && (!i.axe || r.x === i.axe) && (i.max_days == null || (r.ud != null && r.ud <= i.max_days))).slice(0, 40); } },
    { name: 'knowledge_base', description: 'Competitor observations saved by the user: prices, promotions, emails, subject lines, discount %.', execute: () => KB.rows.slice(0, 300).map(({ id, ...r }) => r) },
    { name: 'crm_campaigns', description: 'Insider email, SMS and WhatsApp campaign results 2025-2026 (tests removed). Totals by channel and year, monthly revenue, and campaigns matching an optional query (name or subject), channel and year, sorted by revenue, max 60.', inputSchema: { type: 'object', properties: { query: { type: 'string' }, channel: { type: 'string' }, year: { type: 'string' } } }, execute: async (i) => { const M = await media(); const q = (i.query || '').toLowerCase(); return { by_year: M.crm_years, monthly: M.crm_monthly, campaigns: M.crm.filter((r) => (!i.channel || r.ch === i.channel) && (!i.year || r.d.startsWith(String(i.year))) && (!q || ((r.name || '') + ' ' + (r.subject || '')).toLowerCase().includes(q))).sort((a, b) => (b.rev || 0) - (a.rev || 0)).slice(0, 60) }; } },
    { name: 'media_results', description: 'Imported paid media and GA4 results: daily ad spend, clicks, conversions, revenue and sessions by platform, and top campaigns. Empty until those exports are dropped in.', execute: async () => { const M = await media(); return { daily: M.daily, campaigns: M.campaigns }; } },
    { name: 'website_ga4', description: 'Google Analytics 4 e-shop results 1 Nov-18 Dec 2026 vs same weekdays 2025: daily sessions/add-to-carts/orders/revenue, channels (sessions, conversion, revenue TY vs LY), top brands by product views and online revenue TY vs LY, CRM campaigns with GA4 last-click revenue next to Insider revenue, devices, cities, and monthly totals 2025-2026.', execute: async () => { const W = await web(); return W || 'not loaded'; } },
    { name: 'data_coverage', description: 'Which till data is loaded and the warehouse counts.', execute: () => ov }];
  const prompt = `You are the analyst inside a beauty retail intelligence app for Marionnaud (French perfumery chain). Answer the question using the tools; never invent numbers. Amounts are EUR incl. VAT, net of discounts. Till data covers only 6 Oct-14 Dec 2025 and 30 Nov-7 Dec 2026, so say so when it limits the answer. Website (GA4) data is online only. Be concise: a direct answer first, then up to 5 short bullet points with figures, then one suggested action. Plain text, no tables.\n\nQuestion: ${q}`;
  try {
    const r = await cap.sample(prompt, { tools, signal: askCtl.signal, modelTier: 'default', cache: false, onText: ({ text }) => { out.textContent = text; } });
    out.textContent = r.text;
  } catch (e) { if (e && e.name === 'AbortError') return; out.textContent = e && e.code === 'not_granted' ? 'Claude was not allowed to answer here.' : e && e.code === 'rate_limited' ? 'Too many questions just now. Try again in a minute.' : 'Could not answer: ' + ((e && (e.message || e.code)) || e); }
  finally { $('#ask-go').disabled = false; }
}

/* ---------- start ---------- */
const INIT = { insights: initInsights, journeys: initJourneys, overview: initOverview, product: initProduct, audiences: initAudiences, purchase: initPurchase, web: initWeb, media: initMedia, intel: initIntel, ask: initAsk };
function dbReady() {
  if (cap.db) cap.db.collection('usage_overrides').onSnapshot((s) => { PR.overrides = Object.fromEntries(s.docs.map((d) => [d.id, d.data()])); if (PR.rules) drawRules(); }, () => { });
  if (inited.product && PR.rules) drawRules();
  if (inited.audiences) listAudiences();
  if (inited.intel) { if (cap.db) { $('#f-save').disabled = false; $('#in-empty').textContent = ''; subscribeKB(); } }
  if (inited.ask && cap.sample) $('#ask-out').textContent = '';
}
J('data/overview.json').then((o) => { $('#asof').textContent = o.as_of; }).catch(() => { });
route();
}
