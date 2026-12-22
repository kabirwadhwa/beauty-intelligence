/* Market watch: observations the team saves about competitors. */
import { $, h, td, kpi, bars, n0, today, cap, whenReady } from '../core.js';
import { sales } from '../data.js';
import { twice } from './audiences.js';

export const KB = { rows: [] };
const TYPE = { price: 'Price', promo: 'Promotion', email: 'Email campaign', subject: 'Subject line' };
export function init() {
  $('#f-date').value = today();
  const calc = () => { const r = +$('#f-reg').value, p = +$('#f-promo').value; if (r > 0 && p > 0 && p <= r) $('#f-disc').value = ((1 - p / r) * 100).toFixed(1); };
  $('#f-reg').addEventListener('input', calc); $('#f-promo').addEventListener('input', calc);
  $('#in-form').addEventListener('submit', saveKB);
  $('#in-q').addEventListener('input', drawKB); $('#in-type').addEventListener('change', drawKB);
  whenReady(() => { if (cap.db) { $('#f-save').disabled = false; $('#in-empty').textContent = 'Loading…'; subscribeKB(); } else { $('#f-save').disabled = true; if (cap.done) $('#in-empty').textContent = 'The knowledge base is not available in this view.'; } });
  drawKB();
}
export function subscribeKB() {
  if (!cap.db || KB.sub) return; KB.sub = 1;
  const t = setTimeout(() => { $('#in-empty').textContent = 'Could not load the knowledge base. Reload to try again.'; }, 10000);
  cap.db.collection('kb').onSnapshot((snap) => { clearTimeout(t); KB.loaded = 1; KB.rows = snap.docs.map((d) => ({ id: d.id, ...d.data() })); drawKB(); }, () => { clearTimeout(t); $('#in-empty').textContent = 'Could not load the knowledge base.'; });
}
async function saveKB(e) {
  e.preventDefault(); const msg = $('#f-msg');
  if (!cap.db) { msg.textContent = 'Observations cannot be saved in this view.'; return; }
  const v = (id) => $(id).value.trim(), nv = (id) => $(id).value === '' ? null : +$(id).value;
  const url = v('#f-url'); if (url && !/^https:\/\//.test(url)) { msg.textContent = 'The source link must start with https://'; return; }
  const doc = { type: v('#f-type'), date: v('#f-date'), retailer: v('#f-ret'), brand: v('#f-brand') || null, product: v('#f-prod') || null, regular: nv('#f-reg'), promo: nv('#f-promo'), discount: nv('#f-disc'), mechanic: v('#f-mech') || null, channel: v('#f-ch') || null, subject: v('#f-subj') || null, url: url || null, note: v('#f-note') || null, at: new Date().toISOString() };
  if (!doc.retailer || !doc.date) { msg.textContent = 'Retailer and date are needed.'; return; }
  $('#f-save').disabled = true;
  try { await cap.db.collection('kb').doc('k' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)).set(doc); msg.textContent = 'Saved.'; for (const id of ['#f-brand', '#f-prod', '#f-reg', '#f-promo', '#f-disc', '#f-subj', '#f-url', '#f-note']) $(id).value = ''; }
  catch (err) { msg.textContent = 'Could not save: ' + (err.message || err.code || err); } finally { $('#f-save').disabled = false; }
}
async function drawKB() {
  const q = $('#in-q').value.trim().toLowerCase(), ty = $('#in-type').value;
  const rows = KB.rows.filter((r) => (!ty || r.type === ty) && (!q || [r.retailer, r.brand, r.product, r.subject, r.mechanic, r.note].join(' ').toLowerCase().includes(q))).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  $('#in-tbl tbody').replaceChildren(...rows.map((r) => {
    const del = twice('Delete', () => cap.db.collection('kb').doc(r.id).delete());
    const link = r.url && /^https:\/\//.test(r.url) ? h('a', { href: r.url, target: '_blank', rel: 'noopener' }, 'source') : null;
    return h('tr', {}, td(r.date || ''), td(TYPE[r.type] || r.type || ''), td(r.retailer || ''), h('td', {}, [r.brand, r.product].filter(Boolean).join(' · '), link ? [' ', link] : null), td(r.promo != null ? '€' + r.promo : r.regular != null ? '€' + r.regular : '—', 'n'), td(r.discount != null ? r.discount + '%' : '—', 'n'), td(r.subject || r.mechanic || ''), h('td', {}, del));
  }));
  if (KB.loaded) $('#in-empty').textContent = !KB.rows.length ? 'Nothing here yet. Add your first observation with the form above: a competitor price, a promotion, an email or a subject line.' : '';
  const ret = {}; for (const r of KB.rows) if (r.discount != null && r.retailer) { const o = ret[r.retailer] || (ret[r.retailer] = { s: 0, n: 0 }); o.s += r.discount; o.n++; }
  const types = {}; for (const r of KB.rows) types[r.type] = (types[r.type] || 0) + 1;
  $('#in-kpis').replaceChildren(kpi('Observations', n0(KB.rows.length)), kpi('Retailers tracked', n0(new Set(KB.rows.map((r) => r.retailer)).size)), kpi('Promotions', n0(types.promo || 0)), kpi('Subject lines', n0(types.subject || 0)));
  const S = await sales();
  bars($('#in-depth'), Object.entries(ret).map(([k, o]) => ({ k, d: o.s / o.n })).sort((a, b) => b.d - a.d), 'k', 'd', (v) => v.toFixed(1) + '%', { k: `Marionnaud ${S.label(S.last)}`, d: S.total(S.last).depth * 100 });
}
