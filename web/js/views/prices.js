/* Competitor prices: the same product here, at Sephora and at Nocibé. */
import { h, n0, eurS, share, bars, brandName, axeName, fdateY } from '../core.js';
import { products } from '../data.js';
import { page, grid, small } from '../ui.js';
import { detail, init as catalogue } from './products.js';

export const TABS = [['market', 'Competitor prices'], ['market-notes', 'Market notes']];
const price = (v) => v == null ? '—' : '€' + (v % 1 ? v.toFixed(2) : v), pt = (v) => v == null ? '—' : `${v > .0005 ? '+' : v < -.0005 ? '−' : ''}${Math.abs(v * 100).toFixed(1)}%`;
export async function init() {
  await catalogue(); const D = await products(), P = page('market', 'Market', TABS), L = D.list.filter((r) => r.gap != null), at = Object.values(D.seen).flatMap((s) => Object.values(s).map((x) => x[2])).filter((d) => /^\d{4}-/.test(d)).sort().at(-1);
  const index = (rows, k) => { const x = rows.filter((r) => r[k]); return x.length ? x.reduce((a, r) => a + r.p * r.u, 0) / x.reduce((a, r) => a + r[k] * r.u, 0) - 1 : null; };
  const both = L.filter((r) => r.s0 && r.n0), dear = both.filter((r) => r.p > Math.max(r.s0, r.n0) * 1.02), cheap = L.filter((r) => r.gap < -.02), by = {}; for (const r of L) (by[r.b] ||= []).push(r);
  const B = Object.entries(by).filter(([, r]) => r.length >= 8).map(([b, r]) => ({ k: brandName(b), v: index(r, 'low') })).sort((a, b) => b.v - a.v), show = B.length > 12 ? [...B.slice(0, 8), ...B.slice(-4)] : B, worst = [...dear].sort((a, b) => b.net - a.net);
  const diverge = (box) => { const m = Math.max(...show.map((r) => Math.abs(r.v)), .01); box.className = 'mvs'; box.replaceChildren(...show.map((r) => h('div', { class: 'mv ' + (r.v > 0 ? 'l' : 'g') + ' price' }, h('span', { class: 'mk' }, r.k), h('span', { class: 'mt' }, h('i', { style: `width:${Math.abs(r.v) / m * 50}%` })), h('span', { class: 'md' }, h('b', {}, pt(r.v)))))); };
  P.set({
    period: `Prices read ${fdateY(at)}`, ask: 'Compare our prices with Sephora and Nocibé on our 100 best sellers. Which ones should we cut, and what would it cost? Excel.',
    say: `We are ${pt(Math.abs(index(L, 'low'))).replace('+', '')} ${index(L, 'low') > 0 ? 'dearer' : 'cheaper'} than the lowest regular price of Sephora and Nocibé, on ${n0(L.length)} products.`,
    kpis: [['Against Sephora', pt(index(L, 's0')), `${n0(L.filter((r) => r.s0).length)} products`], ['Against Nocibé', pt(index(L, 'n0')), `${n0(L.filter((r) => r.n0).length)} products`], ['Dearer than both', n0(dear.length), `${eurS(dear.reduce((a, r) => a + r.net, 0))} of sales a year`], ['Cheaper than either', n0(cheap.length), `${eurS(cheap.reduce((a, r) => a + r.net, 0))} of sales a year`]],
    charts: [h('figure', { class: 'chart' }, h('figcaption', {}, h('b', {}, 'Our price against the lowest competitor, by brand'), h('span', { class: 'key' }, h('span', {}, h('i', { class: 'k-whatsapp' }), 'We are cheaper'), h('span', {}, h('i', { class: 'k-hot' }), 'We are dearer'))), (() => { const b = h('div'); diverge(b); return b; })())],
    todo: { rows: worst.slice(0, 3).map((r) => ({ t: `Check the price of ${r.n}`, s: `${brandName(r.b)}. ${price(r.p)} here, ${price(r.s0)} at Sephora, ${price(r.n0)} at Nocibé.`, v: eurS(r.net) + ' a year', ask: `What happens if we match Sephora and Nocibé on ${r.n} (${brandName(r.b)}, retek ${r.id})? Show its sales and margin at today’s price, how it sold at each past discount, and the break-even volume.`, go: 'Test a price cut' })) },
    how: [['Ours', 'Shelf price after the December 2026 cuts.'], ['Theirs', 'Regular price in the price file of the December cuts, or read on their website on 11 December, without codes and promotions. A promotion is shown in the detail of the product.'], ['Average', 'Weighted by the units we sell.'], ['Left out', `${n0(D.list.filter((r) => r.odd).length)} products whose match is not certain or whose price is more than 35% apart, usually another size or a refill.`]],
  });
  const names = [...new Set(L.map((r) => r.b))].map((b) => [b, brandName(b)]).sort((a, b) => a[1].localeCompare(b[1]));
  grid(P.table, { title: 'Prices', key: 'id', sort: 'net', search: 'Search a product, brand or barcode', one: 'product', many: 'products', file: 'competitor_prices.csv', text: (r) => `${r.n} ${brandName(r.b)} ${r.e}`, detail,
    filters: [{ label: 'All brands', options: names, test: (r, v) => r.b === v }, { label: 'All positions', options: [['dear', 'We are dearer'], ['same', 'Same price'], ['cheap', 'We are cheaper']], test: (r, v) => v === 'dear' ? r.gap > .02 : v === 'cheap' ? r.gap < -.02 : Math.abs(r.gap) <= .02 }],
    cols: [{ k: 'n', l: 'Product', f: (r) => small(r.n, brandName(r.b)) }, { k: 'p', l: 'Marionnaud', n: 1, f: (r) => price(r.p) }, { k: 's0', l: 'Sephora', n: 1, f: (r) => price(r.s0) }, { k: 'n0', l: 'Nocibé', n: 1, f: (r) => price(r.n0) }, { k: 'gap', l: 'Against the lowest', n: 1, f: (r) => h('span', { class: r.gap > .02 ? 'down' : r.gap < -.02 ? 'up' : '' }, pt(r.gap)), raw: (r) => (r.gap * 100).toFixed(1) + '%' }, { k: 'net', l: 'Net sales', n: 1, f: (r) => eurS(r.net), raw: (r) => Math.round(r.net) }] }).set(L);
}
