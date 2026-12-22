/* Product catalogue and the replenishment clocks. */
import { $, h, td, kpi, J, nf, n0, eurS, share, brandName, axeName, cap, whenReady } from '../core.js';
import { overview, products } from '../data.js';

const PR = { page: 0, rows: [], per: 25 };
export async function init() {
  const [ov, rules] = await Promise.all([overview(), J('usage_rules')]), M = ov.model;
  $('#pr-kpis').replaceChildren(kpi('Variants resolved', n0(M.variants), 'sold since October 2025'), kpi('With a rebuy clock', n0(M.variants_clock), 'size read from the product name'), kpi('Share with a clock', share(M.variants_clock / M.variants)));
  PR.rules = rules;
  drawRules(); whenReady(listen);
  $('#pr-title').textContent = `${n0(M.variants)} products, ${share(M.variants_clock / M.variants)} with a known rebuy date`;
  $('#pr-lede').textContent = 'Size and family tell the engine how long one unit lasts. That is what turns a purchase into a well-timed reminder.';
  const all = await products();
  const axes = [...new Set(all.map((r) => r.x).filter(Boolean))].sort();
  $('#pr-axe').append(...axes.map((a) => new Option(axeName(a), a)));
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
    const inp = h('input', { type: 'number', min: '1', max: '730', step: '1', inputmode: 'numeric', placeholder: 'days', 'aria-label': 'Override days for ' + (r.famille || r.axe), value: cur ? cur.days : null, class: 'days' });
    const btn = h('button', { type: 'button', class: 'ghost', disabled: !cap.db }, 'Save');
    btn.addEventListener('click', () => saveOverride(k, r, inp.value));
    return h('tr', {}, td(axeName(r.axe)), td(r.famille ? axeName(r.famille) : 'All'), td(r.days_per_unit_size ?? '—', 'n'), td(r.min_days ?? '—', 'n'), td(r.max_days ?? '—', 'n'), td(r.fixed_days ?? '—', 'n'), h('td', {}, h('div', { class: 'row' }, inp, btn)));
  }));
  $('#pr-rules-msg').textContent = cap.db ? 'Saved overrides are fixed days per unit for the whole family.' : 'Overrides cannot be saved in this view.';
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
  $('#pr-tbl tbody').replaceChildren(...rows.map((r) => h('tr', {}, td(r.d), td(brandName(r.b)), td([axeName(r.x), r.f && r.f !== r.x ? ' · ' + axeName(r.f) : ''].join('')), td(r.sz ? r.sz + ' ' + r.su : '—', 'n'), td(r.ud ?? '—', 'n'), td(n0(r.units), 'n'), td(eurS(r.net), 'n'))));
}
function listen() {
  if (cap.db && !PR.sub) PR.sub = cap.db.collection('usage_overrides').onSnapshot((s) => { PR.overrides = Object.fromEntries(s.docs.map((d) => [d.id, d.data()])); drawRules(); }, () => { }) || 1;
  if (!$('#pr-rules').contains(document.activeElement)) drawRules();
}
