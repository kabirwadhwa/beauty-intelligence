/* Rebuy timing: when a customer comes back for the same product, measured on real purchases. */
import { h, J, n0, eurS, share, bars, brandName, axeName, cap, whenReady } from '../core.js';
import { products } from '../data.js';
import { page, grid, small, askButton } from '../ui.js';
import { TABS } from './products.js';

let P, R, rules, saved = {}, fam, sub;
const key = (axe, f) => (axe + '__' + (f || 'ALL')).replace(/[^A-Za-z0-9_]/g, '_');
export async function init() {
  const [D, r] = await Promise.all([products(), J('usage_rules')]); rules = r; P = page('products-rebuy', 'Products', TABS);
  fam = D.family.map(([x, f, days, n]) => ({ x, f, days: Math.round(days), n, name: f === x || axeName(f).toLowerCase() === axeName(x).toLowerCase() ? axeName(x) : `${axeName(x)}, ${axeName(f).toLowerCase()}` })).filter((r) => r.n >= 15).sort((a, b) => a.days - b.days);
  const L = D.list.filter((r) => r.rd && r.by >= 500), soon = L.filter((r) => r.ag >= .1).sort((a, b) => b.net * b.ag - a.net * a.ag);
  const core = fam.filter((r) => !/COFFRET/.test(r.f));
  P.set({
    period: 'Measured on two years of purchases', ask: 'For each category, how long does it take customers to buy the same product again, and how many are due in the next 30 days? One chart and one table.',
    say: `Customers buy their face care again after about ${fam.find((r) => r.x === 'SOIN' && r.f === 'SOIN VISAGE')?.days} days and their fragrance after ${fam.find((r) => r.f === 'ALCOOL')?.days}. A reminder works best just before.`,
    kpis: [['Products with a rebuy date', n0(L.length), '500 buyers or more'], ['Shortest', core[0].days + ' days', core[0].name], ['Longest', core.at(-1).days + ' days', core.at(-1).name], ['Rebought by one in ten or more', n0(soon.length), 'products']],
    charts: [h('figure', { class: 'chart' }, h('figcaption', {}, h('b', {}, 'Usual days between two purchases of the same product')), (() => { const b = h('div', { class: 'bars wide' }); bars(b, fam.filter((r) => !/COFFRET/.test(r.f)), 'name', 'days', (v) => v + ' days'); return b; })())],
    todo: { rows: [{ t: 'Remind customers whose product is running out', s: 'The replenish list uses these gaps.', href: '#customers-lists', onclick: () => dispatchEvent(new CustomEvent('audience:pick', { detail: { actions: ['replenish'] } })), go: 'Open the list' }] },
    how: [['Rebuy days', 'The median gap between two purchases of the same product by the same card, between 14 and 540 days, over two years. Only customers who did rebuy count.'], ['Your rule', 'If you set days for a family, the engine uses them the next time it builds the contact lists.']],
  });
  R = h('div'); P.set({ after: [R] });
  grid(P.table, { title: 'Products customers buy again', key: 'id', sort: 'due', search: 'Search a product or brand', one: 'product', many: 'products', file: 'rebuy.csv', text: (r) => `${r.n} ${brandName(r.b)} ${r.e}`, cols: [{ k: 'n', l: 'Product', f: (r) => small(r.n, brandName(r.b)) }, { k: 'rd', l: 'Rebuy days', n: 1 }, { k: 'ag', l: 'Bought again', n: 1, f: (r) => share(r.ag) }, { k: 'by', l: 'Buyers', n: 1, f: (r) => n0(r.by) }, { k: 'due', l: 'Customers who rebuy', n: 1, f: (r) => n0(r.due) }],
    detail: (r) => askButton(`Build an Excel list of customers who bought ${r.n} (retek ${r.id}) between ${r.rd - 14} and ${r.rd + 30} days ago and have not bought it since, with card number, store, tier and purchase date. Give me the count first.`, 'List the customers to remind') }).set(L.map((r) => ({ ...r, due: Math.round(r.by * r.ag) })));
  whenReady(() => { if (cap.db && !sub) sub = cap.db.collection('usage_overrides').onSnapshot((s) => { saved = Object.fromEntries(s.docs.map((d) => [d.id, d.data()])); draw(); }, () => { }) || 1; draw(); }); draw();
}
function draw() {
  if (!R || R.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return;
  const msg = h('span', { class: 'muted', role: 'status' });
  grid(R, { title: 'Your rules', key: 'k', one: 'family', many: 'families', cols: [{ k: 'name', l: 'Family', fixed: 1 }, { k: 'days', l: 'Measured', n: 1, fixed: 1, f: (r) => r.days ? r.days + ' days' : '—' }, { k: 'mine', l: 'Your days', n: 1, fixed: 1, f: (r) => { const i = h('input', { type: 'number', min: 1, max: 730, inputmode: 'numeric', class: 'days', 'aria-label': 'Days for ' + r.name, value: saved[r.k]?.days }); return h('span', { class: 'row end' }, i, h('button', { type: 'button', class: 'ghost', disabled: !cap.db, onclick: () => keep(r, i.value, msg) }, 'Save')); } }] })
    .set(rules.map((r) => ({ k: key(r.axe, r.famille), axe: r.axe, famille: r.famille, name: r.famille && r.famille !== r.axe ? `${axeName(r.axe)}, ${axeName(r.famille).toLowerCase()}` : axeName(r.axe), days: fam.find((f) => f.x === r.axe && (!r.famille || f.f === r.famille))?.days })));
  R.append(h('p', {}, msg));
}
async function keep(r, v, msg) {
  const doc = cap.db.collection('usage_overrides').doc(r.k), d = Math.round(+v);
  try { if (!v) { await doc.delete(); msg.textContent = 'Rule removed.'; } else if (!(d >= 1 && d <= 730)) msg.textContent = 'Use a number of days from 1 to 730.'; else { await doc.set({ axe: r.axe, famille: r.famille || null, days: d, at: new Date().toISOString() }); msg.textContent = `Saved: ${r.name}, ${d} days.`; } } catch (e) { msg.textContent = 'Not saved: ' + (e.message || e.code || e); }
}
