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
  try { cap.mcp = await claude.use('mcp'); } catch { }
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
  const [ov, pu, cube] = await Promise.all([J('data/overview.json'), purchase(), cubeData()]);
  $('#asof').textContent = ov.as_of;
  const M = Object.fromEntries(ov.model.map((r) => [r.k, r.v]));
  const wk = weekTotals(pu);
  const test = cube.filter((r) => r.r && r.g === 'test').reduce((s, r) => s + r.n, 0);
  const vip = cube.filter((r) => r.r && r.g === 'test' && r.s === 'VIP').reduce((s, r) => s + r.n, 0);
  $('#ov-lede').textContent = `W49 net sales are ${eurS(wk.ty.net)}, ${pctS(pct(wk.ty.net, wk.ly.net))} on last year. ${nf.format(test)} customers who shopped last Christmas are not back yet, ${nf.format(vip)} of them VIPs.`;
  $('#ov-kpis').replaceChildren(
    kpi('Net sales W49 2026', eurS(wk.ty.net), [chg(pct(wk.ty.net, wk.ly.net)), ' vs W49 2025']),
    kpi('Customers to contact', nS(test), 'Christmas comeback, replenish, win back', 'act'),
    kpi('Customers resolved', nS(M.customers), [nS(M.customers_crm), ' matched to CRM']),
    kpi('Products with a rebuy clock', nS(M.variants_clock), ['of ', nS(M.variants), ' variants']));
  const L = [
    ['product', 'Product', 'live', 'Live', `${nS(M.variants)} variants resolved from tills. Beauty PIM feed to connect.`],
    ['audiences', 'Customers & audiences', 'live', 'Live', `${nS(M.customers_crm)} CRM customers from the Insider file. Insider API pending.`],
    ['purchase', 'Purchase intelligence', 'live', 'Live', `${nS(M.transactions)} tickets from back-office and daily extracts.`],
    ['media', 'Media & analytics', 'part', 'Partial', 'Meta Ads and Google Ads via Windsor.ai. GA4 and Meta organic not connected.'],
    ['intel', 'External intelligence', 'build', 'Build up', 'Knowledge base of competitor prices, promotions and emails, filled by you.'],
    ['ask', 'Ask the platform', 'live', 'Live', 'Questions answered by Claude from all of the above.']];
  $('#ov-layers').replaceChildren(...L.map(([id, t, c, s, p]) => h('a', { class: 'layer', href: '#' + id }, h('div', { class: 'row' }, h('b', {}, t), h('span', { class: 'pill ' + c }, s)), h('p', {}, p))));
  $('#ov-gap').textContent = 'Data gap: till data for January to November 2026 is not loaded yet. Until it is, a customer who bought in that period can look like they never came back, and rebuy dates are rough. Upload the 2026 weekly back-office extracts to close it.';
  $('#ov-cov tbody').replaceChildren(...ov.coverage.map((r) => h('tr', {}, td(r.kind), td(r.file), td(r.d0), td(r.d1), td(n0(r.tickets), 'n'), td(n0(r.lines), 'n'))));
}
let _pu, _cube, _st, _prod;
const purchase = () => _pu || (_pu = J('data/purchase.json'));
const cubeData = () => _cube || (_cube = J('data/audience_cube.json'));
const storeCube = () => _st || (_st = J('data/audience_stores.json'));
const products = () => _prod || (_prod = J('data/products.json'));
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
    const rect = S('rect', { x: x + bw * .12, y: m.t + ih - bh, width: Math.max(1, bw * .76), height: bh, rx: 2, fill: 'var(--plumL)' });
    rect.addEventListener('pointermove', (e) => showTip(e, `${r.d}: ${eur(r.net)} · ${n0(r.tickets)} tickets`)); rect.addEventListener('pointerleave', hideTip);
    svg.append(rect);
    if (i % step === 0) { const t = S('text', { x: x + bw / 2, y: H - 8, 'text-anchor': 'middle' }); t.textContent = r.d.slice(8) + '/' + r.d.slice(5, 7); svg.append(t); }
  });
  box.replaceChildren(svg);
}

/* ---------- media ---------- */
const CONN = [
  ['Meta Ads', 'Windsor.ai connector', 'part', 'Connected', 'Spend, reach, clicks and conversions by campaign; audiences and offline conversions later'],
  ['Google Ads', 'Windsor.ai connector', 'part', 'Connected', 'Search and Performance Max spend and results; Customer Match later'],
  ['Google Analytics 4', 'Windsor.ai connector', 'off', 'Not connected', 'Web sessions, funnels and revenue by channel'],
  ['Meta Business (Facebook and Instagram organic)', 'Windsor.ai connector', 'off', 'Not connected', 'Post reach, engagement and products tagged'],
  ['Insider', 'Insider user data APIs', 'off', 'API access pending', 'Push audiences back, read campaign results'],
  ['Mailchimp', 'Mailchimp connector', 'part', 'Connected', 'For retailers on Mailchimp'],
  ['Klaviyo', 'Windsor.ai connector', 'off', 'Not connected', 'For retailers on Klaviyo']];
function initMedia() {
  $('#me-conn tbody').replaceChildren(...CONN.map(([s, r, c, st, w]) => h('tr', {}, td(s), td(r), h('td', {}, h('span', { class: 'pill ' + c }, st)), td(w))));
  $('#me-load').addEventListener('click', loadAccounts); $('#me-pull').addEventListener('click', pullAds);
  $('#me-src').addEventListener('change', () => { $('#me-acc').hidden = $('#me-pull').hidden = true; });
}
const payload = (r) => r && (r.payload !== undefined ? r.payload : r);
async function callW(tool, input) { if (!cap.mcp) throw new Error('Connectors are not available in this view.'); return payload(await cap.mcp.callTool('Windsor.ai', tool, input)); }
async function loadAccounts() {
  const msg = $('#me-msg'), src = $('#me-src').value; msg.textContent = 'Loading accounts…';
  try {
    const p = await callW('get_connectors', { include_actions: false, include_options: false });
    const list = (p && (p.result || p.connectors)) || (Array.isArray(p) ? p : []);
    const c = list.find((x) => x.id === src);
    if (!c || !c.accounts || !c.accounts.length) { msg.textContent = 'No account connected for this platform in Windsor.ai. Connect the retailer\'s ad account there.'; return; }
    const sel = $('#me-acc'); sel.replaceChildren(...c.accounts.map((a) => new Option(a.name ? `${a.name} (${a.id})` : a.id, a.id))); sel.hidden = false; $('#me-pull').hidden = false;
    msg.textContent = `${c.accounts.length} account(s) found. Check they belong to this retailer before reading results.`;
  } catch (e) { msg.textContent = 'Could not reach Windsor.ai: ' + (e.message || e.code || e); }
}
async function pullAds() {
  const msg = $('#me-msg'), src = $('#me-src').value, acc = $('#me-acc').value; $('#me-pull').disabled = true;
  const input = { connector: src, accounts: [acc], fields: ['date', 'campaign', 'spend', 'impressions', 'clicks'], date_preset: 'last_30d', reasoning: 'ad performance panel of the beauty intelligence app' };
  try {
    let p, tries = 0;
    do { msg.textContent = tries ? `Windsor.ai is preparing the report (check ${tries + 1})…` : 'Loading performance…'; p = await callW('get_data', input); tries++; } while (p && p.status === 'pending' && tries < 6);
    const rows = (p && (p.data || (p.result && p.result.data))) || (Array.isArray(p) ? p : []);
    if (!rows.length) { msg.textContent = p && p.status === 'pending' ? 'The report is still being prepared. Try again in a minute.' : 'No rows for the last 30 days.'; return; }
    const num = (v) => +v || 0, by = {}, day = {};
    for (const r of rows) { const k = r.campaign || '(no campaign)'; const o = by[k] || (by[k] = { s: 0, i: 0, c: 0 }); o.s += num(r.spend); o.i += num(r.impressions); o.c += num(r.clicks); day[r.date] = (day[r.date] || 0) + num(r.spend); }
    const T = Object.values(by).reduce((a, o) => ({ s: a.s + o.s, i: a.i + o.i, c: a.c + o.c }), { s: 0, i: 0, c: 0 });
    $('#me-kpis').replaceChildren(kpi('Spend', eur(T.s)), kpi('Impressions', nS(T.i)), kpi('Clicks', nS(T.c)), kpi('CPC', T.c ? '€' + (T.s / T.c).toFixed(2) : '—'));
    $('#me-tbl').hidden = false;
    $('#me-tbl tbody').replaceChildren(...Object.entries(by).sort((a, b) => b[1].s - a[1].s).slice(0, 25).map(([k, o]) => h('tr', {}, td(k), td(eur(o.s), 'n'), td(n0(o.i), 'n'), td(n0(o.c), 'n'), td(o.i ? (o.c / o.i * 100).toFixed(2) + '%' : '—', 'n'), td(o.c ? '€' + (o.s / o.c).toFixed(2) : '—', 'n'))));
    const fig = $('#me-fig'); fig.hidden = false; PU.media = Object.entries(day).sort().map(([d, net]) => ({ d, net, tickets: 0 }));
    drawSpend();
    msg.textContent = `Last 30 days, ${rows.length} rows from Windsor.ai.`;
  } catch (e) { msg.textContent = 'Could not load performance: ' + (e.message || e.code || e); } finally { $('#me-pull').disabled = false; }
}
function drawSpend() {
  const box = $('#me-fig'), rows = PU.media || [], W = box.clientWidth, H = box.clientHeight; if (!W || !rows.length) return;
  const max = Math.max(...rows.map((r) => r.net), 1) * 1.1, m = { l: 46, r: 8, t: 10, b: 24 }, iw = W - m.l - m.r, ih = H - m.t - m.b, bw = iw / rows.length;
  const ns = 'http://www.w3.org/2000/svg', S = (t, a) => { const e = document.createElementNS(ns, t); for (const k in a) e.setAttribute(k, a[k]); return e; };
  const svg = S('svg', { role: 'img', 'aria-label': 'Daily ad spend', viewBox: `0 0 ${W} ${H}` });
  for (const f of [0, .5, 1]) { const y = m.t + ih - ih * f; svg.append(S('line', { x1: m.l, x2: W - m.r, y1: y, y2: y, stroke: 'var(--line)' })); const t = S('text', { x: m.l - 6, y: y + 4, 'text-anchor': 'end' }); t.textContent = eurS(max * f); svg.append(t); }
  rows.forEach((r, i) => { const bh = r.net / max * ih; const rc = S('rect', { x: m.l + i * bw + bw * .12, y: m.t + ih - bh, width: Math.max(1, bw * .76), height: bh, rx: 2, fill: 'var(--gold)' }); rc.addEventListener('pointermove', (e) => showTip(e, `${r.d}: ${eur(r.net)}`)); rc.addEventListener('pointerleave', hideTip); svg.append(rc); });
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
  bars($('#in-depth'), Object.entries(ret).map(([k, o]) => ({ k, d: o.s / o.n })).sort((a, b) => b.d - a.d), 'k', 'd', (v) => v.toFixed(1) + '%', { k: 'Marionnaud W49 (discount on gross)', d: -w.ty.disc / w.ty.gross * 100 });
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
