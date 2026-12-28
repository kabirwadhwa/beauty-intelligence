/* Product catalogue: price, sales, who buys it and whether they buy it again. */
import { h, n0, nS, eur, eurS, share, bars, brandName, axeName, fdate, cap } from '../core.js';
import { products } from '../data.js';
import { page, grid, small, chart, pair, askButton } from '../ui.js';

export const TABS = [['products', 'Catalogue'], ['products-rebuy', 'Rebuy timing']];
const price = (v) => v == null ? '—' : '€' + (v % 1 ? v.toFixed(2) : v);
let P, T, D, ready;
export async function openProduct(r) { await init(); T.set(D.list, { reset: true, open: r.id }); T.query(r.e || r.n); T.box.scrollIntoView({ block: 'start' }); }
export const init = () => ready || (ready = (async () => {
  D = await products(); P = page('products', 'Products', TABS); const L = D.list, by = {}; for (const r of L) { const o = by[r.x] ||= { k: axeName(r.x), net: 0, rb: 0, w: 0 }; o.net += r.net; if (r.ag != null) { o.rb += r.ag * r.by; o.w += r.by; } }
  const again = L.filter((r) => r.by > 2000 && r.ag != null), cats = Object.values(by).filter((r) => r.net > 1e6).sort((a, b) => b.net - a.net), rate = (r) => r.w ? r.rb / r.w : 0;
  const web = L.filter((r) => r.p && r.sp && r.np), cut = L.filter((r) => r.o && r.p && r.p < r.o);
  const hook = again.filter((r) => r.nw > .35).sort((a, b) => b.ag * b.nw - a.ag * a.nw)[0], star = [...again].sort((a, b) => b.ag - a.ag)[0], once = again.filter((r) => r.net > 5e5).sort((a, b) => a.ag - b.ag)[0];
  P.set({
    period: `Sales of ${fdate(D.from_)} 2025 – ${fdate(D.to)} 2026`, ask: 'Which products bring customers back, and which ones do they buy once? Give me the top 20 of each with brand, price, buyers and rebuy rate, in Excel.',
    say: `${n0(L.length)} products matched on their barcode, with price, buyers and rebuy timing. They make nearly all product sales.`,
    kpis: [['Products', n0(L.length), 'at least 10 units sold'], ['Net sales, 12 months', eurS(D.total.net), 'all products'], ['With a competitor price', n0(L.filter((r) => r.sp || r.np).length), 'Sephora or Nocibé'], ['Price cut in December', n0(cut.length), 'on the website']],
    charts: [pair(chart({ title: 'Net sales by category', bars: 1, draw: (b) => bars(b, cats, 'k', 'net', eurS) }), chart({ title: 'Buyers who bought the same product again within a year', bars: 1, draw: (b) => bars(b, cats.map((r) => ({ k: r.k, v: rate(r) })), 'k', 'v', (v) => share(v)) }))],
    todo: { rows: [star && { t: `${star.n} is the most rebought`, s: `${brandName(star.b)}. ${share(star.ag)} of ${n0(star.by)} buyers bought it again, usually after ${star.rd} days.`, href: '#products-rebuy', go: 'See rebuy timing' }, hook && { t: `${hook.n} brings in new customers who stay`, s: `${brandName(hook.b)}. First purchase for ${share(hook.nw)} of its buyers, ${share(hook.ag)} buy it again.` }, once && { t: `${once.n} is bought once`, s: `${brandName(once.b)}. ${eurS(once.net)} of sales, ${share(once.ag, 1)} buy it again. Offer something else after it.` }].filter(Boolean) },
    how: [['Barcode', 'Till products are matched to barcodes through the price list. The rest has no barcode in our files.'], ['Price', 'Shelf price after the December 2026 cuts.'], ['Buyers', 'Loyalty cards over 12 months.'], ['Bought again', 'Share of buyers with a second purchase of the same product within the 12 months.'], ['Rebuy days', 'The usual gap between two purchases of the product by one customer, over two years.']],
  });
  const names = (d, f) => [...new Set(L.map((r) => r[d]).filter(Boolean))].map((v) => [v, f(v)]).sort((a, b) => a[1].localeCompare(b[1]));
  T = grid(P.table, { title: 'Catalogue', key: 'id', sort: 'net', search: 'Search a product, brand or barcode', one: 'product', many: 'products', file: 'products.csv', text: (r) => `${r.n} ${r.b} ${brandName(r.b)} ${r.e} ${r.id} ${r.l || ''}`,
    filters: [{ label: 'All brands', options: names('b', brandName), test: (r, v) => r.b === v }, { label: 'All categories', options: names('x', axeName), test: (r, v) => r.x === v }, { label: 'Any price position', options: [['dear', 'Dearer than competitors'], ['cheap', 'Cheaper than competitors']], test: (r, v) => r.gap != null && (v === 'dear' ? r.gap > .02 : r.gap < -.02) }],
    cols: [{ k: 'n', l: 'Product', f: (r) => small(r.n, brandName(r.b)) }, { k: 'p', l: 'Price', n: 1, f: (r) => price(r.p) }, { k: 'net', l: 'Net sales', n: 1, f: (r) => eurS(r.net), raw: (r) => Math.round(r.net) }, { k: 'by', l: 'Buyers', n: 1, f: (r) => n0(r.by) }, { k: 'ag', l: 'Bought again', n: 1, f: (r) => share(r.ag) }, { k: 'rd', l: 'Rebuy days', n: 1 }, { k: 'w', l: 'E-shop share', n: 1, f: (r) => share(r.w) }, { k: 'gap', l: 'Against lowest competitor', n: 1, f: (r) => r.gap == null ? '—' : `${r.gap > 0 ? '+' : r.gap < 0 ? '−' : ''}${Math.abs(r.gap * 100).toFixed(0)}%`, raw: (r) => r.gap == null ? '' : (r.gap * 100).toFixed(1) + '%' }], detail });
  T.set(L);
})().catch((e) => { ready = null; throw e; }));
/** Everything known about one product. */
export function detail(r) {
  const S = D.seen[r.e] || {}, fact = (l, v, s) => h('div', {}, h('dt', {}, l), h('dd', {}, v), s ? h('small', {}, s) : null);
  const shop = (l, x) => x ? fact(l, x[3] && /^https:\/\//.test(x[3]) ? h('a', { href: x[3], target: '_blank', rel: 'noopener' }, price(x[0])) : price(x[0]), [/^\d{4}-/.test(x[2]) ? `seen ${fdate(x[2])}` : null, x[4] === false ? 'match to check' : null, x[1]].filter(Boolean).join(' · ')) : null;
  return [h('dl', { class: 'facts' }, fact('Barcode', r.e, 'Retek ' + r.id), fact('Family', [axeName(r.x), r.s && axeName(r.s)].filter(Boolean).join(', '), [r.l && brandName(r.l), r.z && r.z + (r.x === 'SOIN' || r.x === 'ALCOOL' ? ' ml' : '')].filter(Boolean).join(' · ')), fact('Marionnaud price', price(r.p), r.o && r.o !== r.p ? 'was ' + price(r.o) : null), shop('Sephora', S.s || r.sp && [r.sp]), shop('Nocibé', S.n || r.np && [r.np]),
    fact('Units, 12 months', n0(r.u), `${share(r.d)} average discount`), fact('First purchase', share(r.nw), 'of buyers had never bought before'), fact('Bought again', share(r.ag, 1), r.rd ? `after ${r.rd} days` : null), fact('VIP and loyal', share(r.ly), 'of buyers')),
  h('div', { class: 'row' }, askButton(`Give me a full profile of the product ${r.n} (${brandName(r.b)}, retek ${r.id}): sales by month, stores and e-shop, discounts, who buys it, what they buy next.`, 'Ask KOR for a profile'), askButton(`Build an Excel list of customers who bought ${r.n} (retek ${r.id}) and should be running out now, with card number, store, last purchase date and tier. Give me the count first.`, 'List the customers to remind'))];
}
