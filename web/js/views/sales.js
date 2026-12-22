/* Sales explorer: pick a week from the palette, choose what to compare with, break it down. */
import { $, $$, h, td, kpi, chg, eur, eurS, n0, nS, nf, pct, pctS, share, range, fdate, wday, addD, brandName, axeName, segmented, save, calm } from '../core.js';
import { columns, spark } from '../charts.js';
import { sales } from '../data.js';

const V = { week: null, cmp: 'ly', tab: 'brand', key: null, sort: 'net', dir: -1, q: '', all: false };
const SHORT = 25;
let S, ready, setCmp, setTab;
export const openSales = async (o) => { location.hash = '#purchase'; await start(); Object.assign(V, { key: null, q: '', sort: 'net', dir: -1 }, o); $('#pu-q').value = V.q; choose(V.week ?? S.last); if (V.key != null) $('#pu-detail').scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' }); };
export const init = () => start();
const start = () => ready || (ready = (async () => {
  S = await sales();
  setCmp = segmented($('#pu-cmp'), V.cmp, (v) => { V.cmp = v; draw(); });
  setTab = segmented($('#pu-tabs'), V.tab, (v) => { V.tab = v; V.key = null; V.all = false; V.sort = 'net'; V.dir = -1; V.q = $('#pu-q').value = ''; table(); });
  $('#pu-q').addEventListener('input', (e) => { V.q = e.target.value; table(); });
  $('#pu-more').addEventListener('click', () => { V.all = true; table(); });
  $('#pu-dl').addEventListener('click', () => { const t = V.list; save(`sales_${S.weeks[V.week].w}_${V.tab}.csv`, [t.cols.map((c) => c.l), ...t.rows.map((r) => t.cols.map((c) => c.raw ? c.raw(r) : r[c.k]))], $('#pu-count')); });
  addEventListener('claude:export', (e) => { if (V.list && !$('#v-purchase').hidden) e.detail.setRows('#pu-tbl tbody', V.list.rows.map((r) => Object.fromEntries(V.list.cols.map((c) => [c.l, String((c.raw ? c.raw(r) : r[c.k]) ?? '')])))); });
  choose(S.last); const box = $('#pu-pal'); box.scrollLeft = box.scrollWidth;
})());

function palette() {
  const box = $('#pu-pal'), nets = S.weeks.map((_, i) => S.total(i).net), max = Math.max(...nets), min = Math.min(...nets), groups = {};
  S.weeks.forEach((w, i) => { const y = S.year(i); (groups[y] || (groups[y] = [])).push(i); });
  const shade = (i) => Math.round(14 + 86 * ((nets[i] - min) / (max - min)) ** .8);
  box.replaceChildren(...Object.entries(groups).map(([y, list]) => {
    const pans = []; let mon; list.forEach((i, n) => { if (n && S.pw(i) == null) pans.push(h('span', { class: 'hole', title: `Not loaded: ${range(addD(S.weeks[list[n - 1]].d1, 1), addD(S.weeks[i].d0, -1))}` })); const m = new Date(S.weeks[i].d1).toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' }), b = pan(i, shade(i)); if (m !== mon) b.dataset.m = mon = m; pans.push(b); });
    return h('div', { class: 'yr' }, h('b', {}, y), h('div', { class: 'pans' }, ...pans));
  }));
}
const pan = (i, s) => h('button', { type: 'button', class: 'pan', style: `--s:${s}%`, 'aria-pressed': i === V.week, 'aria-label': `${S.weeks[i].w}, ${range(S.weeks[i].d0, S.weeks[i].d1)}, ${eurS(S.total(i).net)}`, title: `${S.label(i)} · ${range(S.weeks[i].d0, S.weeks[i].d1)} · ${eurS(S.total(i).net)}`, onclick: () => choose(i) });

function choose(i) {
  V.week = i;
  if (S.ly(i) == null && S.pw(i) != null) V.cmp = 'pw'; else if (S.pw(i) == null || S.ly(i) != null) V.cmp = 'ly';
  if (!$('#pu-pal').children.length) palette(); else $$('#pu-pal .pan').forEach((b, n) => b.setAttribute('aria-pressed', n === i));
  draw();
}
const ref = () => V.cmp === 'ly' ? S.ly(V.week) : S.pw(V.week);
function draw() {
  const i = V.week, c = ref(), [T, R] = S.pair(i, c), promo = S.promoOnly(i, c), W = S.weeks[i], name = V.cmp === 'ly' ? 'last year' : c != null ? S.label(c) : 'the week before';
  setCmp(V.cmp); $('#pu-cmp [data-v=ly]').disabled = S.ly(i) == null; $('#pu-cmp [data-v=pw]').disabled = S.pw(i) == null;
  $('#pu-week').textContent = `${S.label(i)} · ${range(W.d0, W.d1)}`;
  $('#pu-title').textContent = R ? `Stores ${pctS(pct(T.store, R.store))}, e-shop ${pctS(pct(T.eshop, R.eshop))}` : `${eurS(T.net)} of net sales`;
  $('#pu-lede').textContent = `Net of discounts and returns, VAT included${R ? `, against ${range(S.weeks[c].d0, S.weeks[c].d1)}` : ''}. The deeper the shade below, the bigger the week.`;
  $('#pu-cmpnote').textContent = [S.ly(i) == null ? 'The same week last year is not loaded.' : '', promo ? `Tickets with a promotion only, in both weeks: ${S.label(W.promo_only ? i : c)} ${S.year(W.promo_only ? i : c)} was extracted without the full-price tickets. All tickets in ${S.label(i)}: ${W.promo_only ? 'not known' : eurS(S.total(i).net)}.` : S.pw(i) == null ? 'The week before is not loaded.' : ''].filter(Boolean).join(' ');
  $('#pu-kpis').replaceChildren(
    kpi('Net sales', eurS(T.net), R && [chg(pct(T.net, R.net)), ' vs ', eurS(R.net)]), kpi('Stores', eurS(T.store), R && [chg(pct(T.store, R.store)), ` · ${T.stores} open, ${R.stores} then`]),
    kpi('E-shop', eurS(T.eshop), R && [chg(pct(T.eshop, R.eshop)), ' vs ', eurS(R.eshop)]), kpi('Tickets', nS(T.tickets), R && [chg(pct(T.tickets, R.tickets)), ' vs ', nS(R.tickets)]),
    kpi('Average basket', '€' + T.basket.toFixed(2), R && [chg(pct(T.basket, R.basket)), ' vs €' + R.basket.toFixed(2)]), kpi('Discount rate', share(T.depth, 1), R && `${(T.depth - R.depth > 0 ? '+' : '−') + Math.abs((T.depth - R.depth) * 100).toFixed(1)} pts`));
  const day = (d) => { const r = S.byDay[d]; return r && promo ? { net: r.pnet, tickets: r.ptickets } : r; };
  const rows = Array.from({ length: 7 }, (_, n) => { const d = addD(W.d0, n), l = c == null ? null : addD(S.weeks[c].d0, n), a = day(d), b = l && day(l); return { x: `${wday(d)} ${+d.slice(8)}`, v: a?.net, ref: b?.net, tip: `${wday(d)} ${fdate(d)}: ${eur(a?.net)} · ${n0(a?.tickets)} tickets${b ? ` · ${name} ${eur(b.net)} (${pctS(pct(a?.net, b.net))})` : ''}` }; });
  $('#pu-k1').textContent = S.label(i); $('#pu-k2w').hidden = !R; $('#pu-k2').textContent = V.cmp === 'ly' ? 'Same week last year' : S.label(c ?? 0);
  columns($('#pu-daily'), rows, { label: 'Net sales by day', values: true, allx: true });
  table();
}
const NAME = { brand: brandName, category: axeName, store: (k) => 'Store ' + k };
function columnsFor(tab, c) {
  const money = (k, l) => ({ k, l, n: 1, f: (r) => eurS(r[k]) });
  if (tab === 'promos') return [{ k: 'name', l: 'Promotion' }, { k: 'tickets', l: 'Tickets', n: 1, f: (r) => n0(r.tickets) }, money('given', 'Discount given'), { k: 'per', l: 'Per ticket', n: 1, f: (r) => '€' + r.per.toFixed(0), raw: (r) => r.per.toFixed(2) }];
  if (tab === 'products') return [{ k: 'name', l: 'Product' }, { k: 'brand', l: 'Brand' }, { k: 'units', l: 'Units', n: 1, f: (r) => n0(r.units) }, money('net', 'Net sales')];
  const t = [{ k: 'name', l: { brand: 'Brand', category: 'Category', store: 'Store' }[tab] }, money('net', 'Net sales')];
  if (c != null) t.push(money('ref', V.cmp === 'ly' ? 'Last year' : S.label(c)), { k: 'chg', l: 'Change', n: 1, f: (r) => r.chg == null ? (r.net ? 'new' : 'none now') : chg(r.chg), raw: (r) => r.chg == null ? '' : r.chg.toFixed(1) + '%' }, { k: 'diff', l: 'Difference', n: 1, f: (r) => h('span', { class: r.diff >= 0 ? 'up' : 'down' }, (r.diff > 0 ? '+' : '') + eurS(r.diff)) });
  if (tab === 'store') t.push({ k: 'tickets', l: 'Tickets', n: 1, f: (r) => n0(r.tickets) }, { k: 'basket', l: 'Basket', n: 1, f: (r) => r.basket ? '€' + r.basket.toFixed(0) : '—', raw: (r) => r.basket?.toFixed(2) });
  else t.push({ k: 'depth', l: 'Discount', n: 1, f: (r) => share(r.depth), raw: (r) => r.depth == null ? '' : (r.depth * 100).toFixed(1) + '%' });
  if (tab === 'brand') t.push({ k: 'online', l: 'E-shop share', n: 1, f: (r) => share(r.online), raw: (r) => r.online == null ? '' : (r.online * 100).toFixed(1) + '%' });
  return [...t, { k: 'trend', l: '12 weeks', f: (r) => spark(S[tab].net[r.n], V.week), raw: () => '', nosort: 1 }];
}
function table() {
  const i = V.week, c = ref(), w = S.weeks[i].w, tab = V.tab; setTab(tab);
  let rows = tab === 'promos' ? (S.promos[w] || []).map(([name, tickets, d]) => ({ name, tickets, given: -d, per: -d / tickets, net: -d }))
    : tab === 'products' ? (S.products[w] || []).map(([name, b, units, net]) => ({ name, brand: brandName(b), units, net }))
      : S.table(tab, i, c).map((r) => ({ ...r, name: NAME[tab](r.k), chg: r.net && r.ref ? pct(r.net, r.ref) : null, diff: (r.net || 0) - (r.ref || 0), depth: r.gross ? -r.disc / r.gross : null, online: r.net ? (r.eshop || 0) / r.net : null, basket: r.tickets ? r.net / r.tickets : null }));
  const cols = columnsFor(tab, c), q = V.q.trim().toLowerCase();
  if (q) rows = rows.filter((r) => (r.name + ' ' + (r.brand || '') + ' ' + (r.k ?? '')).toLowerCase().includes(q));
  const val = (r) => r[V.sort]; rows.sort((a, b) => { const x = val(a), y = val(b); return x == null ? 1 : y == null ? -1 : typeof x === 'string' ? x.localeCompare(y) * V.dir : (x - y) * V.dir; });
  V.list = { cols, rows };
  const none = { promos: `Promotion names are loaded for ${Object.keys(S.promos).sort().join(', ')}. Pick one of these weeks.`, products: 'No products for this week.' }[tab] || 'Nothing matches.';
  $('#pu-count').textContent = rows.length ? `${nf.format(rows.length)} ${(rows.length === 1 ? { brand: 'brand', category: 'category', store: 'store', promos: 'promotion', products: 'product' } : { brand: 'brands', category: 'categories', store: 'stores', promos: 'promotions', products: 'products' })[tab]}` : none;
  $('#pu-tbl thead').replaceChildren(h('tr', {}, ...cols.map((x) => h('th', { class: x.n ? 'n' : null, 'aria-sort': V.sort === x.k ? (V.dir < 0 ? 'descending' : 'ascending') : null }, x.nosort ? x.l : h('button', { type: 'button', class: 'sort', onclick: () => { V.dir = V.sort === x.k ? -V.dir : x.n ? -1 : 1; V.sort = x.k; table(); } }, x.l)))));
  const can = !['promos', 'products'].includes(tab);
  $('#pu-tbl tbody').replaceChildren(...rows.slice(0, V.all ? undefined : SHORT).map((r) => h('tr', { class: can && r.k === V.key ? 'on' : null }, ...cols.map((x, n) => td(n === 0 && can ? h('button', { type: 'button', class: 'link', onclick: () => { V.key = V.key === r.k ? null : r.k; table(); if (V.key != null) $('#pu-detail').scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' }); } }, r.name) : x.f ? x.f(r) : r[x.k], x.n ? 'n' : n === 0 ? 'cn' : null)))));
  const more = $('#pu-more'); more.hidden = V.all || rows.length <= SHORT; more.textContent = `Show all ${rows.length}`;
  $('#pu-foot').textContent = { brand: 'The 80 biggest brands of the last 12 weeks. Merchandise only: gift cards and services are left out.', store: 'All tickets of the store, services included.', category: 'Merchandise only.', promos: 'The 25 promotions that gave the most discount. A ticket can carry more than one.', products: 'The 20 products with the highest net sales after discounts.' }[tab];
  detail(rows.find((r) => r.k === V.key) || (can && V.key != null ? S.table(tab, i, c).find((r) => r.k === V.key) : null));
}
function detail(r) {
  const box = $('#pu-detail'); box.hidden = !r; if (!r) { box.replaceChildren(); return; }
  const tab = V.tab, net = S[tab].net[r.n], year = S.weeks.map((_, i) => i).filter((i) => S.year(i) === S.year(V.week)), sum = year.reduce((a, i) => a + (net[i] || 0), 0);
  const both = year.filter((i) => S.ly(i) != null).map((i) => S.table(tab, i, S.ly(i)).find((x) => x.k === r.k)).filter(Boolean), a = both.reduce((x, y) => x + (y.net || 0), 0), b = both.reduce((x, y) => x + (y.ref || 0), 0);
  const full = (i) => S.ly(i) != null && !S.promoOnly(i, S.ly(i));
  const chart = h('div', { class: 'fig' });
  box.replaceChildren(h('header', {}, h('h3', {}, NAME[tab](r.k)), h('button', { type: 'button', class: 'ghost sm', onclick: () => { V.key = null; table(); } }, 'Close')),
    h('p', { class: 'say' }, `${eurS(sum)} in the ${year.length} complete weeks loaded this year.${b ? ` On the ${both.length} weeks that can be compared, ${pctS(pct(a, b))} on last year (${eurS(a)} against ${eurS(b)}, promotion tickets only where last year’s week has no others).` : ''}`), chart);
  columns(chart, S.weeks.map((w, i) => ({ x: S.label(i), v: net[i] || 0, ref: S.year(i) === S.year(V.week) && full(i) ? net[S.ly(i)] : null, hot: i === V.week, tip: `${w.w}: ${eur(net[i] || 0)}${full(i) ? ` · last year ${eur(net[S.ly(i)])}` : ''}` })), { label: 'Net sales by week', onpick: (_, i) => choose(i) });
}
