/* Sales: pick a week, choose what to compare it with, break it down. */
import { h, $, eur, eurS, n0, nf, pct, pctS, chg, share, range, fdate, wday, addD, brandName, axeName, calm } from '../core.js';
import { columns, spark } from '../charts.js';
import { sales } from '../data.js';
import { page, grid, choice, select } from '../ui.js';

const V = { week: null, cmp: 'ly', tab: 'brand', key: null, span: 'days' };
const TABS = [['brand', 'Brands'], ['category', 'Categories'], ['store', 'Stores'], ['promos', 'Offers'], ['products', 'Best sellers']];
const NAME = { brand: brandName, category: axeName, store: (k) => 'Store ' + k };
let S, P, T, ready;
export async function openSales(o) { location.hash = '#sales'; await init(); V.week = o.week ?? S.last; V.tab = o.tab || 'brand'; V.key = o.key ?? null; draw(); if (V.key != null) $('tr.detail', P.table)?.previousSibling.scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' }); }
export const init = () => ready || (ready = (async () => {
  S = await sales(); V.week = S.last; P = page('sales', 'Sales');
  T = grid(P.table, { title: 'Breakdown', key: 'key', sort: 'net', search: 'Search', file: () => `sales_${S.weeks[V.week].w}_${V.tab}.csv`, detail: (r) => detail(r) });
  addEventListener('sales:new', async () => { S = await sales(); V.week = S.last; draw(); }); draw();
})().catch((e) => { ready = null; throw e; }));

const ref = () => V.cmp === 'ly' ? S.ly(V.week) : S.pw(V.week);
function draw() {
  const i = V.week; if (V.cmp === 'ly' && S.ly(i) == null) V.cmp = 'pw'; if (V.cmp === 'pw' && S.pw(i) == null) V.cmp = 'ly';
  const c = ref(), [A, B] = S.pair(i, c), promo = S.promoOnly(i, c), W = S.weeks[i], name = V.cmp === 'ly' ? 'last year' : c != null ? S.label(c) : '';
  const line = (k, f) => B ? [chg(pct(A[k], B[k])), ' vs ', f(B[k])] : null, go = (n) => { if (S.weeks[n]) { V.week = n; draw(); } };
  const step = (n, l, t) => h('button', { type: 'button', class: 'ghost sq', 'aria-label': l, disabled: !S.weeks[i + n], onclick: () => go(i + n) }, t);
  P.set({
    period: `${S.label(i)} · ${range(W.d0, W.d1)}`, ask: () => `Analyse sales of ${S.label(i)} ${S.year(i)} against ${name || 'the week before'}: channels, brands, offers and stores. What explains the change?`,
    say: B ? `Stores ${pctS(pct(A.store, B.store))}, e-shop ${pctS(pct(A.eshop, B.eshop))} on ${name}.${promo ? ' Tickets with a promotion only, in both weeks.' : ''}` : `${eurS(A.net)} of net sales.`,
    tools: [step(-1, 'Week before', '‹'), select('Week', S.weeks.map((w, n) => [n, `${S.year(n)} ${S.label(n)} · ${range(w.d0, w.d1)}`]).reverse(), i, (v) => go(+v)), step(1, 'Week after', '›'),
      choice('Compare with', [['ly', 'Last year', S.ly(i) == null], ['pw', 'Week before', S.pw(i) == null]], V.cmp, (v) => { V.cmp = v; draw(); })],
    kpis: [['Net sales', eurS(A.net), line('net', eurS)], ['Tickets', n0(A.tickets), line('tickets', n0)], ['Average basket', '€' + A.basket.toFixed(2), line('basket', (v) => '€' + v.toFixed(2))], ['Discount rate', share(A.depth, 1), B ? `${share(B.depth, 1)} ${name === 'last year' ? 'last year' : 'in ' + name}` : null]],
    chart: V.span === 'days' ? days(i, c, promo, name, B) : weeks(i),
    how: [['Net sales', 'After discounts and returns, VAT included, gift cards included. Brands and categories hold products only.'], ['Last year', 'The same weekdays, 364 days earlier.'], ['Promotion tickets', 'The 2025 files before December and some of early 2026 hold almost only tickets with a promotion. A comparison with such a week uses the promotion tickets of both weeks.'], ['Offers', 'The 25 that gave the most discount. A ticket can carry more than one.']],
  });
  table(c);
}
const span = () => choice('Show', [['days', 'This week'], ['weeks', 'All weeks']], V.span, (v) => { V.span = v; draw(); });
function days(i, c, promo, name, B) {
  const W = S.weeks[i], day = (d) => { const r = S.byDay[d]; return r && promo ? { net: r.pnet, tickets: r.ptickets } : r; };
  const rows = Array.from({ length: 7 }, (_, n) => { const d = addD(W.d0, n), l = c == null ? null : addD(S.weeks[c].d0, n), a = day(d), b = l && day(l); return { x: `${wday(d)} ${+d.slice(8)}`, v: a?.net, ref: b?.net, tip: `${wday(d)} ${fdate(d)}: ${eur(a?.net)} · ${n0(a?.tickets)} tickets${b ? ` · ${name} ${eur(b.net)} (${pctS(pct(a?.net, b.net))})` : ''}` }; });
  return { title: 'Net sales by day', key: B ? [['k-ty', S.label(i)], ['k-ly', name === 'last year' ? 'Last year' : name]] : null, tools: span(), draw: (b) => columns(b, rows, { label: 'Net sales by day', values: true, allx: true }) };
}
function weeks(i) {
  const year = S.weeks.map((_, n) => n).filter((n) => S.year(n) === S.year(i));
  return { title: `Net sales by week, ${S.year(i)}`, key: [['k-ty', 'Net sales'], ['k-hot', 'Selected week'], ['k-ly', 'Last year']], tools: span(), draw: (b) => columns(b, year.map((n) => { const l = S.ly(n), [x, y] = S.pair(n, l); return { x: S.label(n), v: x.net, ref: y?.net, hot: n === i, tip: `${S.label(n)}, ${range(S.weeks[n].d0, S.weeks[n].d1)}: ${eur(x.net)}${y ? ` · last year ${eur(y.net)} (${pctS(pct(x.net, y.net))})` : ''}${S.promoOnly(n, l) ? ' · promotion tickets' : ''}` }; }), { label: 'Net sales by week', onpick: (_, n) => { V.week = year[n]; V.span = 'days'; draw(); } }) };
}
function table(c) {
  const i = V.week, w = S.weeks[i].w, tab = V.tab, money = (k, l) => ({ k, l, n: 1, f: (r) => eurS(r[k]) }), p1 = (k) => (r) => r[k] == null ? '' : (r[k] * 100).toFixed(1) + '%';
  const rows = tab === 'promos' ? (S.promos[w] || []).map(([name, tickets, d]) => ({ key: name, name, tickets, given: -d, net: -d, per: -d / tickets }))
    : tab === 'products' ? (S.products[w] || []).map(([name, b, units, net]) => ({ key: name, name, brand: brandName(b), units, net }))
      : S.table(tab, i, c).map((r) => ({ ...r, key: r.k, name: NAME[tab](r.k), chg: r.net && r.ref ? pct(r.net, r.ref) : null, diff: (r.net || 0) - (r.ref || 0), depth: r.gross ? -r.disc / r.gross : null, online: r.net ? (r.eshop || 0) / r.net : null, basket: r.tickets ? r.net / r.tickets : null }));
  const cols = tab === 'promos' ? [{ k: 'name', l: 'Offer' }, { k: 'tickets', l: 'Tickets', n: 1, f: (r) => n0(r.tickets) }, money('given', 'Discount given'), { k: 'per', l: 'Per ticket', n: 1, f: (r) => '€' + r.per.toFixed(0) }]
    : tab === 'products' ? [{ k: 'name', l: 'Product' }, { k: 'brand', l: 'Brand' }, { k: 'units', l: 'Units', n: 1, f: (r) => n0(r.units) }, money('net', 'Net sales')]
      : [{ k: 'name', l: { brand: 'Brand', category: 'Category', store: 'Store' }[tab] }, money('net', 'Net sales'),
        ...(c != null ? [money('ref', V.cmp === 'ly' ? 'Last year' : S.label(c)), { k: 'chg', l: 'Change', n: 1, f: (r) => r.chg == null ? (r.net ? 'new' : 'none now') : chg(r.chg), raw: (r) => r.chg == null ? '' : r.chg.toFixed(1) + '%' }, { k: 'diff', l: 'Difference', n: 1, f: (r) => h('span', { class: r.diff >= 0 ? 'up' : 'down' }, (r.diff > 0 ? '+' : '') + eurS(r.diff)) }] : []),
        ...(tab === 'store' ? [{ k: 'tickets', l: 'Tickets', n: 1, f: (r) => n0(r.tickets) }, { k: 'basket', l: 'Basket', n: 1, f: (r) => r.basket ? '€' + r.basket.toFixed(0) : '—', raw: (r) => r.basket?.toFixed(2) }] : [{ k: 'depth', l: 'Discount', n: 1, f: (r) => share(r.depth), raw: p1('depth') }]),
        ...(tab === 'brand' ? [{ k: 'online', l: 'E-shop share', n: 1, f: (r) => share(r.online), raw: p1('online') }] : []), { k: 'trend', l: '12 weeks', f: (r) => spark(S[tab].net[r.n], i), raw: () => '', fixed: 1 }];
  const words = { brand: ['brand', 'brands'], category: ['category', 'categories'], store: ['store', 'stores'], promos: ['offer', 'offers'], products: ['product', 'products'] }[tab], last = V.lastTab !== tab; V.lastTab = tab;
  const key = V.key; V.key = null; let list = rows;
  if (key != null) list = rows.sort((a, b) => (b.key === key) - (a.key === key));
  T.set(list, { cols, ...(last || key != null ? { sort: key != null ? null : 'net', dir: -1, reset: true } : {}), ...(key != null || last ? { open: key } : {}),
    o: { tools: [choice('Break down by', TABS, tab, (v) => { V.tab = v; table(ref()); })], one: words[0], many: words[1], detail: ['promos', 'products'].includes(tab) ? null : detail, empty: tab === 'promos' ? 'Offer names are not in the files of this week.' : 'Nothing matches.', note: tab === 'brand' ? 'The 90 biggest brands of the last six months. The rest is under Other brands.' : '' } });
}
function detail(r) {
  const tab = V.tab, year = S.weeks.map((_, n) => n).filter((n) => S.year(n) === S.year(V.week));
  const cmp = year.map((n) => [n, S.ly(n) != null ? S.table(tab, n, S.ly(n)).find((x) => x.k === r.k) : null]), a = cmp.reduce((x, [, y]) => x + (y?.net || 0), 0), b = cmp.reduce((x, [, y]) => x + (y?.ref || 0), 0);
  const fig = h('div', { class: 'fig low' }); setTimeout(() => columns(fig, cmp.map(([n, y]) => ({ x: S.label(n), v: y ? y.net || 0 : S[tab].net[r.n][n] || 0, ref: y?.ref, hot: n === V.week, tip: `${S.label(n)}: ${eur(y ? y.net || 0 : S[tab].net[r.n][n] || 0)}${y?.ref ? ` · last year ${eur(y.ref)}` : ''}` })), { label: 'Net sales by week', onpick: (_, n) => { V.week = year[n]; V.key = r.k; draw(); } }));
  return [h('p', {}, h('b', {}, `${S.year(V.week)} so far: ${b ? `${pctS(pct(a, b))} on last year` : eurS(a)}`), b ? `, ${eurS(a)} against ${eurS(b)} on the same tickets.` : ''), fig];
}
