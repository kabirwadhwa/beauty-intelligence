/* Market notes: what the team sees at competitors. */
import { $, h, n0, today, bars, cap, whenReady, fdateY } from '../core.js';
import { sales } from '../data.js';
import { page, grid, small, chart, twice } from '../ui.js';
import { TABS } from './prices.js';

const TYPE = { price: 'Price', promo: 'Promotion', email: 'Email', subject: 'Subject line' };
let P, T, rows = [], sub, open = false, S;
const field = (label, id, attrs = {}, wide) => h('label', { class: wide ? 'wide' : null }, label, attrs.options ? h('select', { id }, ...attrs.options.map((o) => h('option', { value: Array.isArray(o) ? o[0] : o }, Array.isArray(o) ? o[1] : o))) : h(attrs.rows ? 'textarea' : 'input', { id, ...attrs }));
const form = () => h('form', { class: 'panel', onsubmit: keep }, h('div', { class: 'grid2' }, field('Type', 'f-type', { options: Object.entries(TYPE) }), field('Date seen', 'f-date', { type: 'date', required: true, value: today() }), field('Retailer', 'f-ret', { required: true, maxlength: 60, placeholder: 'Sephora' }), field('Brand', 'f-brand', { maxlength: 60 }), field('Product or campaign', 'f-prod', { maxlength: 140 }, 1),
  field('Regular price €', 'f-reg', { type: 'number', step: '0.01', min: 0, inputmode: 'decimal', oninput: calc }), field('Promotion price €', 'f-promo', { type: 'number', step: '0.01', min: 0, inputmode: 'decimal', oninput: calc }), field('Discount %', 'f-disc', { type: 'number', step: '0.1', min: 0, max: 100, inputmode: 'decimal' }), field('Mechanic', 'f-mech', { options: [['', 'None'], '% off', '% off from threshold', 'Gift with purchase', '2 for 1 / multibuy', 'Free shipping', 'Loyalty points', 'Other'] }), field('Subject line', 'f-subj', { maxlength: 200 }, 1), field('Link', 'f-url', { type: 'url', maxlength: 400, placeholder: 'https://' }, 1), field('Notes', 'f-note', { rows: 2, maxlength: 600 }, 1)),
  h('div', { class: 'row' }, h('button', { class: 'btn', type: 'submit', id: 'f-save', disabled: !cap.db }, 'Save'), h('span', { class: 'muted', id: 'f-msg', role: 'status' }, cap.db || !cap.done ? '' : 'Notes cannot be saved in this view.')));
function calc() { const r = +$('#f-reg').value, p = +$('#f-promo').value; if (r > 0 && p > 0 && p <= r) $('#f-disc').value = ((1 - p / r) * 100).toFixed(1); }
export async function init() {
  P = page('market-notes', 'Market', TABS); S = await sales();
  T = grid(P.table, { title: 'Notes', key: 'id', sort: 'date', search: 'Search the notes', one: 'note', many: 'notes', empty: 'No note yet. Add a competitor price, a promotion or an email you have seen.', file: 'market_notes.csv', text: (r) => [r.retailer, r.brand, r.product, r.subject, r.mechanic, r.note].join(' '), filters: [{ label: 'All types', options: Object.entries(TYPE), test: (r, v) => r.type === v }],
    cols: [{ k: 'retailer', l: 'Retailer', f: (r) => small(r.retailer, TYPE[r.type] || r.type) }, { k: 'what', l: 'What', f: (r) => small(r.what || '—', [r.mechanic, r.note].filter(Boolean).join(' · ')) }, { k: 'price', l: 'Price', n: 1, f: (r) => r.price != null ? '€' + r.price : '—' }, { k: 'discount', l: 'Discount', n: 1, f: (r) => r.discount != null ? r.discount + '%' : '—' }, { k: 'date', l: 'Seen', n: 1, f: (r) => r.date ? fdateY(r.date) : '—' }, { k: 'del', l: '', fixed: 1, f: (r) => h('span', { class: 'row end' }, r.url && /^https:\/\//.test(r.url) ? h('a', { href: r.url, target: '_blank', rel: 'noopener' }, 'Link') : null, twice('Delete', () => cap.db.collection('kb').doc(r.id).delete())) }] });
  draw(); whenReady(() => { if (cap.db && !sub) sub = cap.db.collection('kb').onSnapshot((s) => { rows = s.docs.map((d) => ({ id: d.id, ...d.data() })); draw(); }, () => T.set([], { o: { empty: 'The notes could not be loaded.' } })) || 1; const b = $('#f-save'); if (b) b.disabled = !cap.db; });
}
function draw() {
  const by = {}; for (const r of rows) if (r.discount != null && r.retailer) { const o = by[r.retailer] ||= { s: 0, n: 0 }; o.s += r.discount; o.n++; } const ret = Object.entries(by).map(([k, o]) => ({ k, d: o.s / o.n })).sort((a, b) => b.d - a.d);
  if (!P.form) { P.form = h('details', { class: 'adder' }, h('summary', { class: 'btn' }, 'Add a note'), form()); P.set({ tools: [P.form] }); }
  P.set({ period: 'Written by the team', say: rows.length ? `${n0(rows.length)} notes on ${n0(new Set(rows.map((r) => r.retailer)).size)} retailers.` : 'Note what you see at competitors: a price, a promotion, an email, a subject line.',
    ask: () => `Here are our notes on competitors: ${JSON.stringify(rows.slice(0, 60).map(({ id, at, url, ...r }) => Object.fromEntries(Object.entries(r).filter(([, v]) => v != null && v !== '')))).slice(0, 9000)}. Summarise what they are doing against our own offers of the latest week, in a short table.`,
    more: ret.length ? [chart({ title: 'Average discount seen, by retailer', bars: 1, draw: (b) => bars(b, ret, 'k', 'd', (v) => v.toFixed(1) + '%', { k: `Marionnaud ${S.label(S.last)}`, d: S.total(S.last).depth * 100 }) })] : null });
  T.set(rows.map((r) => ({ ...r, what: [r.brand, r.product || r.subject].filter(Boolean).join(' · '), price: r.promo ?? r.regular })));
}
async function keep(e) {
  e.preventDefault(); const msg = $('#f-msg'), v = (id) => $(id).value.trim() || null, n = (id) => $(id).value === '' ? null : +$(id).value; if (!cap.db) return;
  if (v('#f-url') && !/^https:\/\//.test(v('#f-url'))) { msg.textContent = 'The link must start with https://'; return; }
  const doc = { type: v('#f-type'), date: v('#f-date'), retailer: v('#f-ret'), brand: v('#f-brand'), product: v('#f-prod'), regular: n('#f-reg'), promo: n('#f-promo'), discount: n('#f-disc'), mechanic: v('#f-mech'), subject: v('#f-subj'), url: v('#f-url'), note: v('#f-note'), at: new Date().toISOString() };
  $('#f-save').disabled = true;
  try { await cap.db.collection('kb').doc('k' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)).set(doc); msg.textContent = 'Saved.'; for (const id of ['#f-brand', '#f-prod', '#f-reg', '#f-promo', '#f-disc', '#f-subj', '#f-url', '#f-note']) $(id).value = ''; } catch (err) { msg.textContent = 'Not saved: ' + (err.message || err.code || err); } finally { $('#f-save').disabled = false; }
}
