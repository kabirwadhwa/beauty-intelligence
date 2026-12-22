/* Shell: routing, the menu, search (Ctrl K) and start-up. A page's module loads when it is first opened. */
import { $, $$, h, J, fdateY, brandName, axeName, loadCapabilities } from './core.js';
import { sales, overview } from './data.js';

const FILE = { purchase: 'sales' };
const TITLE = Object.fromEntries($$('#nav a').map((a) => [a.dataset.v, a.textContent]));
const VIEWS = Object.keys(TITLE), started = new Set();
const view = () => { const v = location.hash.slice(1); return VIEWS.includes(v) ? v : 'insights'; };
const load = (v) => import(`./views/${FILE[v] || v}.js`);

async function route() {
  const v = view();
  for (const n of VIEWS) $('#v-' + n).hidden = n !== v;
  $$('#nav a').forEach((a) => a.dataset.v === v ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  menu(false);
  if (started.has(v)) return; started.add(v);
  try { await (await load(v)).init(); } catch (e) { started.delete(v); console.error(e); fail(v); }
}
function fail(v) {
  const box = $('#v-' + v); $('.fail', box)?.remove();
  box.append(h('div', { class: 'note fail', role: 'alert' }, h('p', {}, 'This page could not load its data.'), h('button', { type: 'button', class: 'ghost', onclick: (e) => { e.target.parentNode.remove(); route(); } }, 'Try again')));
}
addEventListener('hashchange', () => { route(); scrollTo(0, 0); $('#main').focus({ preventScroll: true }); });

/* menu on small screens */
const burger = $('#burger'), menu = (on) => { document.documentElement.classList.toggle('menu', on); burger.setAttribute('aria-expanded', on); };
burger.addEventListener('click', () => menu(burger.getAttribute('aria-expanded') !== 'true'));
$('#main').addEventListener('click', () => menu(false));
$('.skip').addEventListener('click', (e) => { e.preventDefault(); $('#main').focus(); });

/* search */
const pal = $('#pal'), input = $('#pal-q'), box = $('#pal-list'); let index, hits = [], cur = 0;
const go = (v) => { location.hash = '#' + v; };
async function build() {
  const S = await sales(), open = async (o) => (await load('purchase')).openSales({ week: S.last, ...o });
  return [...VIEWS.map((v) => ({ t: TITLE[v], s: 'Page', go: () => go(v) })),
    ...S.brand.keys.filter((k) => k !== 'OTHER BRANDS').map((k) => ({ t: brandName(k), s: 'Brand', x: k, go: () => open({ tab: 'brand', key: k }) })),
    ...S.category.keys.filter((k) => k !== '?').map((k) => ({ t: axeName(k), s: 'Category', x: k, go: () => open({ tab: 'category', key: k }) })),
    ...S.store.keys.map((k) => ({ t: 'Store ' + k, s: 'Store', go: () => open({ tab: 'store', key: k }) }))];
}
async function openPal() {
  if (pal.open) return; pal.showModal(); input.value = ''; hits = []; box.replaceChildren();
  index = index || await build().catch(() => VIEWS.map((v) => ({ t: TITLE[v], s: 'Page', go: () => go(v) }))); find();
}
function find() {
  const q = input.value.trim().toLowerCase(), score = (r) => { const t = r.t.toLowerCase(), i = t.indexOf(q); return i === 0 ? 0 : i > 0 && /\W/.test(t[i - 1]) ? 1 : i > 0 ? 2 : (r.x || '').toLowerCase().includes(q) ? 3 : 9; };
  hits = q ? index.map((r) => [score(r), r]).filter(([s]) => s < 9).sort((a, b) => a[0] - b[0]).slice(0, 8).map(([, r]) => r) : index.slice(0, VIEWS.length);
  if (q.length > 2) hits.push({ t: input.value.trim(), s: 'Ask Claude', go: async () => { const text = input.value.trim(); (await load('ask')).askNow(text); } });
  cur = 0; draw();
}
function draw() {
  box.replaceChildren(...(hits.length ? hits.map((r, i) => h('div', { class: 'hit', role: 'option', id: 'hit' + i, 'aria-selected': i === cur ? 'true' : 'false', onclick: () => run(i), onpointermove: () => { if (cur !== i) { cur = i; mark(); } } }, h('span', {}, r.t), h('small', {}, r.s))) : [h('p', { class: 'muted' }, 'Nothing found. Type a few more letters to ask Claude.')])); mark();
}
const mark = () => { [...box.children].forEach((e, i) => e.setAttribute('aria-selected', i === cur)); input.setAttribute('aria-activedescendant', 'hit' + cur); box.children[cur]?.scrollIntoView({ block: 'nearest' }); };
const run = (i) => { const r = hits[i]; if (!r) return; pal.close(); r.go(); };
input.addEventListener('input', () => index && find());
input.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); cur = (cur + (e.key === 'ArrowDown' ? 1 : hits.length - 1)) % (hits.length || 1); mark(); } else if (e.key === 'Enter') { e.preventDefault(); run(cur); } });
pal.addEventListener('click', (e) => { if (e.target === pal) pal.close(); });
$('#find').addEventListener('click', openPal);
if (/Mac|iPhone|iPad/.test(navigator.platform)) $('#find-key').textContent = '⌘ K';
addEventListener('keydown', (e) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openPal(); } else if (e.key === 'Escape') menu(false); });

overview().then((o) => { $('#asof').textContent = fdateY(o.as_of); $('#tenant').textContent = o.tenant.name; }).catch(() => { });
loadCapabilities();
load('audiences');   // listens for groups sent over from other pages
route();
