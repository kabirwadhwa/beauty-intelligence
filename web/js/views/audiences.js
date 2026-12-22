/* Audience builder over the engine's recommendations. */
import { $, $$, h, td, kpi, bars, eurS, eur, n0, nS, nf, share, brandName, axeName, SEGNAME, ACTION, BAND, cap, whenReady, save, fdateY } from '../core.js';
import { audienceCube, storeCube, overview } from '../data.js';

const F = { a: new Set(), s: new Set(), c: new Set(), q: new Set(), b: '', x: '' };
const SEGS = Object.keys(SEGNAME), CH = { store: 'Store', 'e-shop': 'E-shop' };
let last, ready, stop;
addEventListener('audience:pick', async (e) => { await init(); clear(); const d = e.detail; for (const [set, v] of [[F.a, d.actions], [F.s, d.segments], [F.c, d.channels]]) for (const x of v || []) set.add(x); F.b = d.brand || ''; sync(); draw(); });

export const init = () => ready || (ready = (async () => {
  const [cube, ov] = await Promise.all([audienceCube(), overview()]);
  const chips = (box, set, items) => $(box).replaceChildren(...items.map(([v, l]) => h('button', { type: 'button', 'data-v': v, 'aria-pressed': 'false', onclick: () => { set.has(v) ? set.delete(v) : set.add(v); sync(); draw(); } }, l)));
  chips('#au-a', F.a, Object.entries(ACTION).map(([k, v]) => [k, v[0]])); chips('#au-q', F.q, Object.entries(BAND).map(([k, v]) => [+k, v]));
  chips('#au-s', F.s, SEGS.filter((s) => s !== '(none)' && cube.some((r) => r.s === s)).map((s) => [s, SEGNAME[s]])); chips('#au-c', F.c, Object.entries(CH));
  const opts = (k, name) => [...new Set(cube.map((r) => r[k]))].filter((v) => v !== 'OTHER BRANDS' && v !== '?').sort((a, b) => name(a).localeCompare(name(b))).map((v) => new Option(name(v), v));
  $('#au-b').append(...opts('b', brandName)); $('#au-x').append(...opts('x', axeName));
  $('#au-b').addEventListener('change', (e) => { F.b = e.target.value; draw(); }); $('#au-x').addEventListener('change', (e) => { F.x = e.target.value; draw(); });
  $('#au-reset').addEventListener('click', () => { clear(); sync(); draw(); });
  $('#au-save').addEventListener('click', request); $('#au-dl').addEventListener('click', download);
  bars($('#au-base'), ov.baseline.filter((r) => r.n > 1000 && r.s !== 'GONE AWAY').map((r) => ({ s: SEGNAME[r.s] || r.s, r: r.r })), 's', 'r', (v) => share(v, 1));
  const m = ov.ranking;
  $('#au-lede').textContent = `Everyone here has a reason to hear from you, as of ${fdateY(ov.as_of)}, counted over every purchase loaded. One customer in ten is held back so the lift can be measured.`;
  $('#au-how').textContent = `Each customer is placed by how recently, how often and where they buy, and gets the rate at which similar customers bought in the last 30 days. That chance times their usual ticket is the expected sale, and the list is in that order. Checked on ${nf.format(m.customers)} customers the ranking had not seen, the best-placed tenth bought ${m.top_decile_lift.toFixed(1)} times as often as the average. It says who is likely to buy, not who buys because you wrote: only the holdout can tell you that.`;
  draw(); whenReady(listen);
})());
const clear = () => { for (const s of [F.a, F.s, F.c, F.q]) s.clear(); F.b = F.x = ''; };
function sync() { for (const [id, set] of [['#au-a', F.a], ['#au-s', F.s], ['#au-c', F.c], ['#au-q', F.q]]) $$('button', $(id)).forEach((b) => b.setAttribute('aria-pressed', set.has(id === '#au-q' ? +b.dataset.v : b.dataset.v))); $('#au-b').value = F.b; $('#au-x').value = F.x; }

/** Counts for a set of filters. Also used by the assistant. */
export function count(cube, f) {
  const has = (set, v) => !set || !set.size || set.has(v), o = { n: 0, hold: 0, out: 0, v: 0, e: 0, seg: {}, br: {}, act: {} };
  for (const r of cube) {
    if (!has(f.a, r.a) || !has(f.s, r.s) || !has(f.c, r.c) || !has(f.q, r.q) || (f.b && r.b !== f.b) || (f.x && r.x !== f.x)) continue;
    if (!r.r) { o.out += r.n; continue; } if (!r.t) { o.hold += r.n; continue; }
    o.n += r.n; o.v += r.v; o.e += r.e; o.seg[r.s] = (o.seg[r.s] || 0) + r.n; o.br[r.b] = (o.br[r.b] || 0) + r.n; o.act[r.a] = (o.act[r.a] || 0) + r.n;
  }
  return o;
}
const sorted = (o, name) => Object.entries(o).map(([k, n]) => ({ k: name(k), n })).sort((a, b) => b.n - a.n);
async function draw() {
  const cube = await audienceCube(), S = last = count(cube, F);
  $('#au-kpis').replaceChildren(kpi('To contact', n0(S.n), 'reachable in Insider', 'act'), kpi('Expected sales, 30 days', eurS(S.e), S.n ? `€${(S.e / S.n).toFixed(2)} each` : null), kpi('Held back', n0(S.hold), 'to measure the lift'), kpi('Not reachable', n0(S.out), 'no CRM profile'));
  $('#au-say').textContent = !S.n ? 'Nobody matches. Remove a filter.' : 'Expected sales are what these customers would probably spend anyway. The campaign is worth what it adds on top.';
  bars($('#au-seg'), sorted(S.seg, (k) => SEGNAME[k] || k), 'k', 'n', n0); bars($('#au-br'), sorted(S.br, brandName).slice(0, 10), 'k', 'n', n0);
  const by = {}; if (!F.c.size || F.c.has('store')) for (const r of await storeCube()) if ((!F.a.size || F.a.has(r.a)) && (!F.s.size || F.s.has(r.s)) && (!F.q.size || F.q.has(r.q))) { const o = by[r.st] || (by[r.st] = { n: 0, e: 0 }); o.n += r.n; o.e += r.e; }
  $('#au-st tbody').replaceChildren(...Object.entries(by).sort((a, b) => b[1].e - a[1].e).slice(0, 10).map(([k, o]) => h('tr', {}, td('Store ' + k), td(n0(o.n), 'n'), td(eurS(o.e), 'n'))));
  $('#au-stn').textContent = F.b || F.x ? 'Store figures do not follow the brand and category filters.' : '';
}
const words = () => [F.a.size ? [...F.a].map((a) => ACTION[a][0]).join(', ') : 'All reasons', F.q.size ? [...F.q].sort().map((q) => BAND[q]).join(', ') : null, F.s.size ? [...F.s].map((s) => SEGNAME[s]).join(', ') : null, F.c.size ? [...F.c].map((c) => CH[c]).join(', ') : null, F.b && brandName(F.b), F.x && axeName(F.x)].filter(Boolean).join(' · ');
async function request() {
  const msg = $('#au-msg'), name = $('#au-name').value.trim(), b = $('#au-save');
  if (!cap.db) { msg.textContent = 'Requests cannot be saved in this view.'; return; }
  if (!name) { msg.textContent = 'Give the audience a name first.'; $('#au-name').focus(); return; }
  if (!last?.n) { msg.textContent = 'This audience is empty.'; return; }
  b.disabled = true;
  try {
    await cap.db.collection('audiences').doc('a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)).set({ name, filters: { actions: [...F.a], segments: [...F.s], channels: [...F.c], bands: [...F.q].sort(), brand: F.b || null, category: F.x || null, reachable_only: true }, summary: words(), to_contact: last.n, holdout: last.hold, status: 'requested', at: new Date().toISOString(), tenant: 'mrn' });
    msg.textContent = `Requested “${name}”. Ask in the project chat to build the files.`; $('#au-name').value = '';
  } catch (e) { msg.textContent = 'Could not save: ' + (e.message || e.code || e); } finally { b.disabled = false; }
}
function listen() {
  const tb = $('#au-saved tbody'), line = (t) => tb.replaceChildren(h('tr', {}, h('td', { colspan: 6, class: 'muted', 'data-l': '' }, t)));
  if (!cap.db) { line(cap.done ? 'Requests are not available in this view.' : 'Loading…'); return; }
  if (stop) return; line('Loading…');
  const slow = setTimeout(() => line('Could not load the requests. Reload to try again.'), 12000);
  stop = cap.db.collection('audiences').onSnapshot((snap) => {
    clearTimeout(slow);
    const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.at || '').localeCompare(a.at || ''));
    if (!rows.length) { line('None yet. Build one above and request its files.'); return; }
    tb.replaceChildren(...rows.map((r) => h('tr', {}, td(r.name), td(r.summary || ''), td(n0(r.to_contact), 'n'), h('td', {}, h('span', { class: 'pill ' + (r.status === 'ready' ? 'live' : 'req') }, r.status === 'ready' ? 'Ready' : 'Requested')), td((r.at || '').slice(0, 10)), h('td', {}, twice('Delete', () => cap.db.collection('audiences').doc(r.id).delete())))));
  }, () => { clearTimeout(slow); line('Could not load the requests.'); }) || 1;
}
/** A delete that needs a second press, since there is no undo. */
export function twice(label, act) {
  const b = h('button', { type: 'button', class: 'del' }, label); let armed;
  b.addEventListener('click', () => { if (!armed) { armed = setTimeout(() => { armed = 0; b.textContent = label; }, 4000); b.textContent = 'Press again to ' + label.toLowerCase(); return; } clearTimeout(armed); b.disabled = true; act().catch(() => { armed = 0; b.disabled = false; b.textContent = 'Not deleted. Try again'; }); });
  return b;
}
const download = () => save('audience_summary.csv', [['Filters', words()], ['To contact', last.n], ['Held back', last.hold], ['Not reachable', last.out], ['Expected sales in 30 days (EUR)', Math.round(last.e)], [], ['Segment', 'To contact'], ...sorted(last.seg, (k) => SEGNAME[k] || k).map((r) => [r.k, r.n]), [], ['Brand', 'To contact'], ...sorted(last.br, brandName).map((r) => [r.k, r.n])], $('#au-msg'));
