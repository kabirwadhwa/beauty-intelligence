/* Home: ask, then the latest full week in one screen. */
import { $, h, eur, eurS, eurD, n0, nf, pct, pctS, chg, share, range, fdate, wday, addD, brandName, axeName, ACTION } from '../core.js';
import { columns, movers } from '../charts.js';
import { sales, audienceCube, products } from '../data.js';
import { page, pair } from '../ui.js';
import { openSales } from './sales.js';
import { askKor } from './kor.js';

/** Biggest gains and losses in euros. */
export function moved(rows, name, n) {
  const d = rows.filter((r) => r.net && r.ref && (r.net > 2000 || r.ref > 2000)).map((r) => ({ key: r.k, k: name(r.k), d: r.net - r.ref, sub: pctS(pct(r.net, r.ref)) })).sort((a, b) => b.d - a.d);
  return [...d.filter((r) => r.d > 0).slice(0, n), ...d.filter((r) => r.d < 0).slice(-n)];
}
let P;
export async function init() {
  P = page('home', 'Home');
  const box = h('input', { id: 'home-q', autocomplete: 'off', placeholder: 'Ask KOR for an analysis, a PowerPoint, an Excel, a list…', 'aria-label': 'Ask KOR' });
  P.box.prepend(h('form', { class: 'askbar', onsubmit: (e) => { e.preventDefault(); const q = box.value.trim(); if (q) { box.value = ''; askKor(q); } else location.hash = '#kor'; } }, box, h('button', { class: 'btn', type: 'submit' }, 'Ask KOR')));
  addEventListener('sales:new', draw); await draw();
}
async function draw() {
  const [S, cube, cat] = await Promise.all([sales(), audienceCube(), products()]), i = S.last, c = S.ly(i) ?? S.pw(i), [T, R] = S.pair(i, c), W = S.weeks[i], vs = S.ly(i) != null ? 'last year' : S.label(c);
  const d = (k) => R && pct(T[k], R[k]), line = (k) => R ? [chg(d(k)), ` on ${vs}`] : null;
  // the year so far, on the weeks that have a last year; promotion tickets only where one side has no others
  const yr = S.weeks.map((_, n) => n).filter((n) => S.year(n) === S.year(i) && S.ly(n) != null).map((n) => S.pair(n, S.ly(n))), ytd = pct(yr.reduce((a, [x]) => a + x.net, 0), yr.reduce((a, [, x]) => a + x.net, 0));
  let from = W.d0; while (S.byDay[addD(from, -1)] && from > addD(W.d1, -20)) from = addD(from, -1);
  const rows = []; for (let x = from; x <= W.d1; x = addD(x, 1)) { const r = S.byDay[x], l = S.byDay[addD(x, -364)]; rows.push({ x: `${wday(x)} ${+x.slice(8)}`, v: r.net, ref: l?.net, tip: `${wday(x)} ${fdate(x)}: ${eur(r.net)}${l ? ` · last year ${eur(l.net)} (${pctS(pct(r.net, l.net))})` : ''}` }); }
  const A = {}; for (const r of cube) if (r.r && r.t) { const o = A[r.a] ||= { n: 0, e: 0, top: 0 }; o.n += r.n; o.e += r.e; if (r.q === 1) o.top += r.n; }
  const best = Object.entries(A).sort((a, b) => b[1].e - a[1].e)[0], brands = R ? S.table('brand', i, c).filter((r) => r.k !== 'OTHER BRANDS') : [], down = brands.slice().sort((a, b) => (a.net - a.ref) - (b.net - b.ref))[0];
  const dear = cat.list.filter((r) => r.s0 && r.n0 && r.p > Math.max(r.s0, r.n0) * 1.02), dearNet = dear.reduce((a, r) => a + r.net, 0);
  P.set({
    period: `${S.label(i)} · ${range(W.d0, W.d1)}`, ask: `Explain the result of ${S.label(i)} ${S.year(i)} against ${vs}: what drove it, in stores and online, and what to do about it. Keep it short, with one chart.`,
    say: R ? `Sales are ${d('net') < 0 ? 'down' : 'up'} ${Math.abs(d('net')).toFixed(1)}% on ${vs}, a difference of ${eurS(Math.abs(T.net - R.net))}. ${Math.abs(d('tickets')) > Math.abs(d('basket')) ? `It comes from ${d('tickets') < 0 ? 'fewer' : 'more'} tickets, not from the basket.` : `It comes from a ${d('basket') < 0 ? 'smaller' : 'bigger'} basket, not from the number of tickets.`}` : null,
    kpis: [['Net sales', eurS(T.net), line('net')], ['Stores', eurS(T.store), line('store')], ['E-shop', eurS(T.eshop), line('eshop')], [`${S.year(i)} so far`, isFinite(ytd) ? pctS(ytd) : '—', `on last year, ${yr.length} weeks`]],
    chart: { title: `Net sales by day, ${range(from, W.d1)}`, key: rows.some((r) => r.ref) ? [['k-ty', 'This year'], ['k-ly', 'Same weekday last year']] : null, draw: (b) => columns(b, rows, { label: 'Net sales by day against the same weekday last year', values: true, gap: 60 }) },
    todo: { title: 'Needs attention', rows: [
      { t: `Contact the ${ACTION[best[0]][0].replace(/^(?!Christmas)./, (c) => c.toLowerCase())} list`, s: `${nf.format(best[1].n)} customers. ${ACTION[best[0]][1]}.`, v: eurS(best[1].e) + ' expected', href: '#customers-lists', onclick: () => dispatchEvent(new CustomEvent('audience:pick', { detail: { actions: [best[0]] } })), go: 'Open the list' },
      down && { t: `${brandName(down.k)} is losing the most`, s: `${eurS(down.net)} against ${eurS(down.ref)} ${vs === 'last year' ? 'last year' : 'the week before'}, ${pctS(pct(down.net, down.ref))}.`, v: eurD(down.net - down.ref), ask: `Why is ${brandName(down.k)} down in ${S.label(i)} ${S.year(i)} against ${vs}? Split stores and e-shop, visits and basket, offers and products.`, go: 'Ask KOR why' },
      { t: `${n0(dear.length)} products cost more here than at Sephora and Nocibé`, s: 'After the December price cuts, on their regular prices.', v: eurS(dearNet) + ' a year', href: '#market', go: 'See the prices' }].filter(Boolean) },
    more: R ? [h('h2', {}, `What moved against ${vs}`), pair(h('section', {}, h('h3', {}, 'Brands'), mv((b) => movers(b, moved(brands, brandName, 5), (r) => openSales({ tab: 'brand', key: r.key, week: i })))),
      h('section', {}, h('h3', {}, 'Stores'), mv((b) => movers(b, moved(S.table('store', i, c), (k) => 'Store ' + k, 5), (r) => openSales({ tab: 'store', key: r.key, week: i })))))] : null,
    how: [['Net sales', 'After discounts and returns, VAT included, gift cards included.'], ['Last year', 'The same weekdays, 364 days earlier. Some 2025 weeks were extracted with promotion tickets only: comparisons with them use the promotion tickets of both years.'], ['Expected sales', 'What these customers will probably spend in the next 30 days, contacted or not.']],
  });
}
const mv = (f) => { const b = h('div', { class: 'mvs' }); f(b); return b; };
