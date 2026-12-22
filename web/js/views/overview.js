/* This week: the briefing. Everything is computed from the latest complete week. */
import { $, h, td, kpi, chg, eur, eurS, n0, nS, pct, pctS, share, nf, range, fdate, fdateY, wday, addD, brandName, axeName, ACTION } from '../core.js';
import { columns, movers } from '../charts.js';
import { sales, overview, audienceCube } from '../data.js';
import { openSales } from './sales.js';

const rank = (n) => n === 1 ? 'biggest' : n === 2 ? 'second biggest' : n === 3 ? 'third biggest' : null;
/** Biggest gains and losses in euros. */
export function moved(rows, name, n) {
  const d = rows.filter((r) => r.net && r.ref && (r.net > 2000 || r.ref > 2000)).map((r) => ({ key: r.k, k: name(r.k), d: r.net - r.ref, sub: pctS(pct(r.net, r.ref)) })).sort((a, b) => b.d - a.d);
  const up = d.filter((r) => r.d > 0).slice(0, n), down = d.filter((r) => r.d < 0).slice(-n); return [...up, ...down];
}
export async function init() {
  const [S, ov, cube] = await Promise.all([sales(), overview(), audienceCube()]);
  const i = S.last, ly = S.ly(i), pw = S.pw(i), c = ly ?? pw, [T, R] = S.pair(i, c), W = S.weeks[i];
  const year = S.weeks.map((w, n) => n).filter((n) => S.year(n) === S.year(i)), place = rank(1 + year.filter((n) => S.total(n).net > T.net).length);
  const vs = ly != null ? 'last year' : pw != null ? S.label(pw) : null, d = R && pct(T.net, R.net);
  $('#ov-week').textContent = `${S.label(i)} · ${range(W.d0, W.d1)}`;
  $('#ov-title').textContent = place && ly == null ? `${eurS(T.net)}: the ${place} week loaded this year` : R ? `Sales ${d < 0 ? 'down' : 'up'} ${Math.abs(d).toFixed(1)}% on ${vs}` : `${eurS(T.net)} of sales`;
  const recent = year.filter((n) => n < i && n >= i - 4 && S.ly(n) != null).map((n) => { const [a, b] = S.pair(n, S.ly(n)); return [n, pct(a.net, b.net), pct(a.eshop, b.eshop)]; }).slice(-2);
  const L = [];
  if (R) L.push(`${pctS(d)} on ${vs}, with ${nS(T.tickets)} tickets (${pctS(pct(T.tickets, R.tickets))}) at an average €${T.basket.toFixed(0)} (€${R.basket.toFixed(0)}). Stores ${pctS(pct(T.store, R.store))}, e-shop ${pctS(pct(T.eshop, R.eshop))}.`);
  if (ly == null && recent.length) L.push(`Last year’s ${S.label(i)} is not loaded. The latest weeks that can be compared were ${recent.map(([n, p, e]) => `${S.label(n)} ${pctS(p)} (e-shop ${pctS(e)})`).join(' and ')} on last year.`);
  $('#ov-lede').textContent = L.join(' ');
  $('#ov-kpis').replaceChildren(
    kpi('Net sales', eurS(T.net), R && [chg(d), ' vs ', eurS(R.net)]), kpi('Stores', eurS(T.store), R && [chg(pct(T.store, R.store)), ` · ${T.stores} stores`]),
    kpi('E-shop', eurS(T.eshop), R && [chg(pct(T.eshop, R.eshop)), ` · ${share(T.eshop / T.net)} of sales`]), kpi('Average basket', '€' + T.basket.toFixed(0), R && [chg(pct(T.basket, R.basket)), ' vs €' + R.basket.toFixed(0)]),
    kpi('Discount rate', share(T.depth, 1), R && `${share(R.depth, 1)} ${ly != null ? 'last year' : 'the week before'}`));
  // the run of days up to now, back to the first gap (three weeks at most)
  let from = W.d1; while (S.byDay[addD(from, -1)] && from > addD(W.d1, -20)) from = addD(from, -1);
  const rows = []; for (let x = from; x <= W.d1; x = addD(x, 1)) { const r = S.byDay[x], l = S.byDay[addD(x, -364)]; rows.push({ x: `${wday(x)[0]} ${+x.slice(8)}`, v: r.net, ref: l?.net, hot: x >= W.d0, tip: `${wday(x)} ${fdate(x)}: ${eur(r.net)}${l ? ` · last year ${eur(l.net)} (${pctS(pct(r.net, l.net))})` : ' · last year not loaded'}` }); }
  $('#ov-cap').textContent = `Net sales by day, ${range(from, W.d1)}`;
  $('#ov-key').hidden = !rows.some((r) => r.ref);
  columns($('#ov-chart'), rows, { label: 'Net sales by day against the same weekday last year', values: true, gap: 34 });
  $('#ov-moved').textContent = R ? `What moved against ${vs}` : 'What moved';
  if (R) {
    movers($('#ov-brands'), moved(S.table('brand', i, c), brandName, 6), (r) => openSales({ tab: 'brand', key: r.key, week: i }));
    movers($('#ov-cats'), moved(S.table('category', i, c), axeName, 3), (r) => openSales({ tab: 'category', key: r.key, week: i }));
    movers($('#ov-stores'), moved(S.table('store', i, c), (k) => 'Store ' + k, 3), (r) => openSales({ tab: 'store', key: r.key, week: i }));
  }
  drawPlan(cube);
  const K = ov.checks, no = K.weeks_without_last_year.length;
  $('#ov-gap').replaceChildren(...[K.gaps.length ? `The tills are missing for ${K.gaps.map(([a, b]) => range(a, b)).join(' and ')}. A customer who only bought in those days looks absent.` : null,
    no ? `${no} of this year’s weeks have no matching week last year, because 2025 is loaded from ${fdateY(K.from)} only.` : null,
    K.promo_only_weeks?.length ? `${K.promo_only_weeks.length} weeks (${K.promo_only_text}) were extracted with promotion tickets only. Comparisons with them use the promotion tickets of both weeks.` : null,
    `${share(1 - K.tickets_without_card)} of tickets carry a card.`].filter(Boolean).map((t) => h('p', {}, t)));
  $('#ov-cov tbody').replaceChildren(...ov.coverage.map((r) => h('tr', {}, td(r.kind), td(r.file), td(fdateY(r.d0)), td(fdateY(r.d1)), td(n0(r.tickets), 'n'), td(n0(r.lines), 'n'))));
}
function drawPlan(cube) {
  const by = {}; let all = 0, top = 0, topE = 0, allE = 0;
  for (const r of cube) if (r.r && r.t) { const o = by[r.a] || (by[r.a] = { n: 0, e: 0 }); o.n += r.n; o.e += r.e; all += r.n; allE += r.e; if (r.q === 1) { top += r.n; topE += r.e; } }
  $('#ov-plan-note').textContent = `${nf.format(all)} customers have a reason to hear from you and can be reached. The first ${nf.format(top)} carry ${share(topE / allE)} of the expected sales, so start there.`;
  const mx = Math.max(...Object.values(by).map((o) => o.e));
  $('#ov-plan').replaceChildren(...Object.entries(by).sort((a, b) => b[1].e - a[1].e).map(([k, o]) => h('a', { class: 'prow', href: '#audiences', onclick: () => { sessionPick(k); } },
    h('span', {}, h('b', {}, ACTION[k][0]), h('small', {}, ACTION[k][1])), h('span', { class: 'ptrack' }, h('span', { class: 'pbar', style: `width:${o.e / mx * 100}%` })),
    h('span', { class: 'pv' }, nS(o.n), h('small', {}, `€${(o.e / o.n).toFixed(0)} expected each`)))));
}
const sessionPick = (a) => dispatchEvent(new CustomEvent('audience:pick', { detail: { actions: [a] } }));
