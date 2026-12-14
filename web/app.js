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
const views = ['overview', 'product', 'audiences', 'purchase', 'media', 'intel', 'ask'];
const inited = {};
function route() {
  const v = views.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'overview';
  for (const x of views) $('#v-' + x).hidden = x !== v;
  for (const a of $$('#nav a')) { if (a.dataset.v === v) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }
  if (!inited[v]) { inited[v] = 1; (INIT[v] || (() => { }))(); }
  scrollTo(0, 0);
}
addEventListener('hashchange', route);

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
    ['media', 'Media & CRM results', mediaOn ? 'live' : 'part', mediaOn ? 'Live' : 'Waiting for files', mediaOn ? (med.crm.length ? `${nf.format(med.crm.length)} Insider campaigns loaded. Meta, Google Ads and GA4 files still to come.` : 'Meta, Google Ads and GA4 from your exports.') : 'Meta, Google Ads, GA4 and Insider exports. Nothing dropped yet.'],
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

/* ---------- media ---------- */
const PLAT = { meta: 'Meta Ads', google_ads: 'Google Ads', ga4: 'GA4' };
const CHN = { email: 'Email', sms: 'SMS', whatsapp: 'WhatsApp' }, CHC = { email: 'var(--pl)', sms: 'var(--acc)', whatsapp: 'light-dark(#2f7d6d,#6fcab6)' };
const CONN = [
  ['Insider email, SMS, WhatsApp', 'Analytics exports from the Insider panel', 'crm', 'Insider Analytics keys (connector built)'],
  ['Insider audiences', 'Segment CSV upload, holdout left out', 'out', 'Insider UCD key (connector built)'],
  ['Meta Ads', 'Ads Manager export, daily by campaign', 'meta', 'Meta Marketing API, system user token'],
  ['Google Ads', 'Campaign report, segmented by day', 'google_ads', 'Google Ads API, developer token'],
  ['Google Analytics 4', 'Traffic acquisition export with Date', 'ga4', 'GA4 Data API or free BigQuery export']];
const STEPS = [
  ['Meta Ads', 'Ads Manager, Campaigns tab, Breakdown by time: Day, then Export table data.', 'Campaign name, Amount spent, Impressions, Link clicks, Purchases, Purchases conversion value'],
  ['Google Ads', 'Campaigns, Segment by time: Day, then Download.', 'Campaign, Cost, Impr., Clicks, Conversions, Conv. value, Currency code'],
  ['GA4', 'Reports, Acquisition, Traffic acquisition, add Date as a secondary dimension, then Download CSV.', 'Session source / medium, Sessions, Key events, Total revenue']];
const ME = { page: 0, per: 50 };
async function initMedia() {
  const M = await media();
  const has = { meta: 0, google_ads: 0, ga4: 0 }; for (const r of M.daily) has[r.p] = 1;
  $('#me-conn tbody').replaceChildren(...CONN.map(([s, r, k, api]) => { const on = k === 'out' || (k === 'crm' ? M.crm.length : has[k]); return h('tr', {}, td(s), td(r), h('td', {}, h('span', { class: 'pill ' + (on ? 'live' : 'off') }, k === 'out' ? 'Files ready' : on ? 'Loaded' : 'No file yet')), td(api)); }));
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
    { name: 'data_coverage', description: 'Which till data is loaded and the warehouse counts.', execute: () => ov }];
  const prompt = `You are the analyst inside a beauty retail intelligence app for Marionnaud (French perfumery chain). Answer the question using the tools; never invent numbers. Amounts are EUR incl. VAT, net of discounts. Till data covers only 6 Oct-14 Dec 2025 and 30 Nov-7 Dec 2026, so say so when it limits the answer. Be concise: a direct answer first, then up to 5 short bullet points with figures, then one suggested action. Plain text, no tables.\n\nQuestion: ${q}`;
  try {
    const r = await cap.sample(prompt, { tools, signal: askCtl.signal, modelTier: 'default', cache: false, onText: ({ text }) => { out.textContent = text; } });
    out.textContent = r.text;
  } catch (e) { if (e && e.name === 'AbortError') return; out.textContent = e && e.code === 'not_granted' ? 'Claude was not allowed to answer here.' : e && e.code === 'rate_limited' ? 'Too many questions just now. Try again in a minute.' : 'Could not answer: ' + ((e && (e.message || e.code)) || e); }
  finally { $('#ask-go').disabled = false; }
}

/* ---------- start ---------- */
const INIT = { overview: initOverview, product: initProduct, audiences: initAudiences, purchase: initPurchase, media: initMedia, intel: initIntel, ask: initAsk };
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
