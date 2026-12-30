/* Shell: sections, the menu, search (Ctrl K) and start-up. A page's module loads when it is first opened. */
import { $, $$, h, fdateY, brandName, axeName, loadCapabilities } from './core.js';
import { sales, overview, products } from './data.js';

/* every page: [section in the menu, name, module, which of its pages] */
export const PAGES = {
  kor: ['kor', 'Ask KOR', 'kor'], home: ['home', 'Home', 'home'], company: ['company', 'Control room', 'company'], map: ['map', 'Company map', 'map'],
  customers: ['customers', 'Customers', 'people'], 'customers-journeys': ['customers', 'Customer behaviours', 'journeys'], 'customers-lists': ['customers', 'Contact lists', 'lists'],
  products: ['products', 'Products', 'products'], 'products-rebuy': ['products', 'Rebuy timing', 'rebuy'],
  sales: ['sales', 'Sales', 'sales'],
  marketing: ['marketing', 'CRM campaigns', 'crm'], 'marketing-ads': ['marketing', 'Meta Ads', 'ads'], 'marketing-web': ['marketing', 'Website', 'web'],
  market: ['market', 'Competitor prices', 'prices'], 'market-notes': ['market', 'Market notes', 'notes'], data: ['data', 'Data', 'data'] };
/* addresses of the earlier version */
const OLD = { insights: 'customers', overview: 'home', journeys: 'customers-journeys', audiences: 'customers-lists', purchase: 'sales', web: 'marketing-web', ads: 'marketing-ads', media: 'marketing', product: 'products', intel: 'market-notes', ask: 'kor' };
const started = new Set(), main = $('#main');
for (const v of Object.keys(PAGES)) main.append(h('section', { class: 'view', id: 'v-' + v, hidden: true }));
$('#v-kor').append(h('div', { id: 'kor-host' }));
const view = () => { const v = location.hash.slice(1); return PAGES[v] ? v : OLD[v] || 'home'; };
const load = (v) => import(`./views/${PAGES[v][2]}.js`);

async function route() {
  const v = view();
  for (const n of Object.keys(PAGES)) $('#v-' + n).hidden = n !== v;
  document.documentElement.classList.toggle('chat', v === 'kor'); document.documentElement.classList.toggle('wide', v === 'map' || v === 'company');
  $$('#nav a').forEach((a) => a.dataset.v === PAGES[v][0] ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  menu(false);
  if (started.has(v)) return; started.add(v);
  try { await (await load(v)).init(); } catch (e) { started.delete(v); console.error(e); fail(v); }
}
function fail(v) {
  const box = $('#v-' + v); $('.fail', box)?.remove();
  box.append(h('div', { class: 'panel fail', role: 'alert' }, h('p', {}, 'This page could not load its data.'), h('button', { type: 'button', class: 'ghost', onclick: (e) => { e.target.parentNode.remove(); route(); } }, 'Try again')));
}
addEventListener('hashchange', () => { route(); scrollTo(0, 0); if (view() !== 'kor') main.focus({ preventScroll: true }); });

/* menu on small screens */
const burger = $('#burger'); function menu(on) { document.documentElement.classList.toggle('menu', on); burger.setAttribute('aria-expanded', on); }
burger.addEventListener('click', () => menu(burger.getAttribute('aria-expanded') !== 'true'));
main.addEventListener('click', () => menu(false));
$('.skip').addEventListener('click', (e) => { e.preventDefault(); main.focus(); });

/* search */
const pal = $('#pal'), input = $('#pal-q'), box = $('#pal-list'); let index, hits = [], cur = 0;
const go = (v) => { location.hash = '#' + v; }, pages = Object.entries(PAGES).map(([v, [, t]]) => ({ t, s: 'Page', go: () => go(v) }));
async function build() {
  const [S, P] = await Promise.all([sales(), products()]), open = async (o) => (await load('sales')).openSales(o);
  return [...pages,
    ...S.brand.keys.filter((k) => k !== 'OTHER BRANDS').map((k) => ({ t: brandName(k), s: 'Brand', x: k, go: () => open({ tab: 'brand', key: k }) })),
    ...S.category.keys.filter((k) => k !== '?').map((k) => ({ t: axeName(k), s: 'Category', x: k, go: () => open({ tab: 'category', key: k }) })),
    ...S.store.keys.map((k) => ({ t: 'Store ' + k, s: 'Store', go: () => open({ tab: 'store', key: k }) })),
    ...P.list.map((r) => ({ t: r.n, s: brandName(r.b), x: r.e, late: 1, go: async () => { go('products'); (await load('products')).openProduct(r); } }))];
}
async function openPal() {
  if (pal.open) return; pal.showModal(); input.value = ''; hits = []; box.replaceChildren();
  index = index || await build().catch(() => pages); find();
}
function find() {
  const q = input.value.trim().toLowerCase(), words = q.split(/\s+/), score = (r) => { const t = r.t.toLowerCase(), i = t.indexOf(q), l = r.late ? 4 : 0; return i === 0 ? l : i > 0 && /\W/.test(t[i - 1]) ? 1 + l : i > 0 ? 2 + l : (r.x || '').toLowerCase().includes(q) ? 3 + l : r.late && words.every((w) => (t + ' ' + r.s.toLowerCase()).includes(w)) ? 8 : 9; };
  hits = q ? index.map((r) => [score(r), r]).filter(([s]) => s < 9).sort((a, b) => a[0] - b[0]).slice(0, 7).map(([, r]) => r) : pages;
  if (q.length > 2) hits.push({ t: input.value.trim(), s: 'Ask KOR', go: async () => { const text = input.value.trim(); (await load('kor')).askKor(text); } });
  cur = q.length > 24 || / .* /.test(q) ? hits.length - 1 : 0; draw();
}
function draw() {
  box.replaceChildren(...(hits.length ? hits.map((r, i) => h('div', { class: 'hit', role: 'option', id: 'hit' + i, 'aria-selected': 'false', onclick: () => run(i), onpointermove: () => { if (cur !== i) { cur = i; mark(); } } }, h('span', {}, r.t), h('small', {}, r.s))) : [h('p', { class: 'muted' }, 'Nothing found. Type a few more letters to ask KOR.')])); mark();
}
const mark = () => { [...box.children].forEach((e, i) => e.setAttribute('aria-selected', i === cur)); input.setAttribute('aria-activedescendant', 'hit' + cur); box.children[cur]?.scrollIntoView({ block: 'nearest' }); };
const run = (i) => { const r = hits[i]; if (!r) return; pal.close(); r.go(); };
input.addEventListener('input', () => index && find());
input.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); cur = (cur + (e.key === 'ArrowDown' ? 1 : hits.length - 1)) % (hits.length || 1); mark(); } else if (e.key === 'Enter') { e.preventDefault(); run(cur); } });
pal.addEventListener('click', (e) => { if (e.target === pal) pal.close(); });
$('#find').addEventListener('click', openPal);
if (/Mac|iPhone|iPad/.test(navigator.platform)) $('#find-key').textContent = '⌘ K';
addEventListener('keydown', (e) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openPal(); } else if (e.key === 'Escape') menu(false); });

const asof = () => sales().then((S) => { $('#asof').textContent = fdateY(S.weeks[S.last].d1); }).catch(() => { });
addEventListener('sales:new', asof); asof();
overview().then((o) => { $('#tenant').textContent = o.tenant.name; }).catch(() => { });
loadCapabilities();
load('customers-lists');   // listens for groups sent over from other pages
route();
