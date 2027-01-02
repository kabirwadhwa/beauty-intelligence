/* Shared helpers: DOM, numbers, dates, names, capabilities. */
/** The product's name comes from brand.js, the only place that holds it. */
export const BRAND = window.BRAND, ASK = 'Ask ' + BRAND;
/** The two competitors of the made-up retailer. */
export const RIVAL = ['Rival A', 'Rival B'];
/** Where a request leads: answers need the live tool. */
export const NEEDS_LIVE = 'Answers need the live tool. Book a demo to ask on your own data.';
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export const nf = new Intl.NumberFormat('en-GB');
const bad = (v) => v == null || isNaN(v);
export const n0 = (v) => bad(v) ? '—' : nf.format(Math.round(v));
export const eur = (v) => bad(v) ? '—' : (v < 0 ? '−' : '') + '€' + nf.format(Math.abs(Math.round(v)));
export const eurS = (v) => { if (bad(v)) return '—'; const a = Math.abs(v); return (v < 0 ? '−' : '') + '€' + (a >= 1e6 ? (a / 1e6).toFixed(2) + 'M' : a >= 1e4 ? (a / 1e3).toFixed(0) + 'k' : nf.format(Math.round(a))); };
export const eurD = (v) => bad(v) ? '—' : (v > 0 ? '+' : '') + eurS(v);
export const nS = (v) => bad(v) ? '—' : v >= 1e6 ? (v / 1e6).toFixed(2) + 'M' : v >= 1e4 ? (v / 1e3).toFixed(0) + 'k' : nf.format(Math.round(v));
export const pct = (a, b) => (a == null || !b) ? null : (a / b - 1) * 100;
export const pctS = (p) => p == null || !isFinite(p) ? '—' : (p > 0 ? '+' : p < 0 ? '−' : '') + Math.abs(p).toFixed(1) + '%';
export const share = (x, dp = 0) => x == null || !isFinite(x) ? '—' : (x * 100).toFixed(dp) + '%';

/** Build an element. Children are text or nodes, never markup. */
export function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) e.append(k instanceof Node ? k : String(k));
  return e;
}
export const svgEl = (t, a) => { const e = document.createElementNS('http://www.w3.org/2000/svg', t); for (const k in a) e.setAttribute(k, a[k]); return e; };
export const td = (v, cls) => h('td', { class: cls }, v);
export const chg = (p, goodUp = true) => h('span', { class: p == null ? '' : (p >= 0) === goodUp ? 'up' : 'down' }, pctS(p));
export const kpi = (l, v, d, cls) => h('div', { class: 'kpi ' + (cls || '') }, h('div', { class: 'l' }, l), h('div', { class: 'v' }, v), d ? h('div', { class: 'd' }, d) : null);

export function bars(box, rows, label, value, fmtv, refRow) {
  const max = Math.max(...rows.map((r) => r[value] || 0), refRow ? refRow[value] : 0, 1e-9);
  const all = [...(refRow ? [{ _ref: 1, ...refRow }] : []), ...rows];
  if (!all.length) { box.replaceChildren(h('p', { class: 'muted sm' }, 'Nothing to show for these filters.')); return; }
  box.replaceChildren(...all.map((r) => h('div', { class: 'bar' + (r._ref ? ' ref' : ''), title: r.tip || null },
    h('span', { class: 't', title: r[label] }, r[label]), h('span', { class: 'tr' }, h('span', { class: 'f', style: `width:${Math.max(0, (r[value] || 0) / max * 100)}%` })), h('span', { class: 'v' }, fmtv(r[value])))));
}

/* dates: ISO strings handled in UTC so no time zone can shift a day */
const at = (d) => new Date(d + 'T12:00:00Z');
export const addD = (d, n) => { const x = at(d); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
export const daysBetween = (a, b) => Math.round((at(b) - at(a)) / 864e5);
export const fdate = (d) => at(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
export const fdateY = (d) => at(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
export const wday = (d) => at(d).toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' });
/* the demo lives on the Monday after its last week of sales */
export const today = () => '2026-12-21';
export const now = () => today() + new Date().toISOString().slice(10);
export const range = (a, b) => a.slice(0, 4) !== b.slice(0, 4) ? `${fdateY(a)} – ${fdateY(b)}` : a.slice(0, 7) === b.slice(0, 7) ? `${+a.slice(8)}–${fdateY(b)}` : `${fdate(a)} – ${fdateY(b)}`;

/* names: tills write brands and categories in capitals */
const NAMES = { 'HOUSE BRAND': 'Own brand', 'OTHER BRANDS': 'Other brands', 'MAISON TAVARY': 'Maison Tavary' };
export const AXENAME = { FRAGRANCE: 'Fragrance', SKINCARE: 'Skincare', MAKEUP: 'Make-up', SPA: 'Spa treatment', SUN: 'Suncare', HAIR: 'Haircare', BODY: 'Bath & body', ACCESSORIES: 'Accessories', HYGIENE: 'Hygiene', FACE: 'Face care', BODYCARE: 'Body care', GIFTSET: 'Gift sets', EYES: 'Eyes', COMPLEXION: 'Complexion', LIPS: 'Lips', NAILS: 'Nails', '?': 'Unknown' };
export const brandName = (s) => s == null ? '' : NAMES[s] || String(s).toLowerCase().replace(/(^|[\s.(&'-])\p{L}/gu, (m) => m.toUpperCase());
export const axeName = (s) => AXENAME[s] || brandName(s);
export const SEGNAME = { VIP: 'VIP', LOYAL: 'Loyal', REGULAR: 'Regular', 'ONE-OFFS': 'One-off', NEW: 'New', LAPSED: 'Lapsed', INACTIVE: 'Inactive', '(none)': 'Not in CRM' };
export const ACTION = {
  second_visit: ['Second visit', 'One visit so far, in the last three months'],
  christmas_comeback: ['Christmas comeback', 'Bought last Christmas, not yet this one'],
  replenish: ['Replenish', 'Their product is running out'],
  win_back: ['Win back', 'No purchase for six months or more'] };
export const BAND = { 1: 'Top 10%', 2: 'Next 15%', 3: 'Next 25%', 4: 'Other half' };

/* tooltip */
const tip = $('#tip');
export function showTip(e, text) {
  tip.hidden = false; tip.textContent = text;
  const y = e.clientY - tip.offsetHeight - 12;
  tip.style.left = Math.max(8, Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8)) + 'px'; tip.style.top = (y < 8 ? e.clientY + 18 : y) + 'px';
}
export const hideTip = () => { tip.hidden = true; };

/* data files, fetched once each */
const files = new Map();
export function J(name) {
  if (!files.has(name)) files.set(name, fetch('data/' + name + '.json').then((r) => { if (!r.ok) throw new Error(`${name}: ${r.status}`); return r.json(); }).catch((e) => { files.delete(name); throw e; }));
  return files.get(name);
}

/* The live tool saves to a shared database and asks Claude. Here, what you save lives in this page until you close it. */
function memory() {
  const all = {};
  const coll = (name) => {
    const c = all[name] ||= { docs: new Map(), subs: new Set() }, tell = () => { const docs = [...c.docs].map(([id, d]) => ({ id, data: () => d })); for (const f of c.subs) f({ docs }); };
    return { doc: (id) => ({ async set(d) { c.docs.set(id, d); tell(); }, async delete() { c.docs.delete(id); tell(); } }), onSnapshot(f) { c.subs.add(f); tell(); return () => c.subs.delete(f); } };
  };
  return { collection: coll };
}
export const cap = { db: memory(), done: true, dl: { async save({ filename, data }) { const u = URL.createObjectURL(new Blob([data], { type: 'text/csv' })), a = h('a', { href: u, download: filename }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 1e4); } } };
export const whenReady = (fn) => fn();

export function toCSV(rows) {
  const cellOf = (x) => { let s = x == null ? '' : String(x); if (/^[=+\-@\t]/.test(s) && isNaN(+s)) s = "'" + s; return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  return rows.map((r) => r.map(cellOf).join(',')).join('\n');
}
export async function save(filename, rows, msg) {
  try { await cap.dl.save({ filename, data: '\ufeff' + toCSV(rows) }); msg.textContent = 'Saved ' + filename + '.'; } catch { msg.textContent = 'The file was not saved.'; }
}
export const segmented = (box, value, onpick) => { const set = (v) => $$('button', box).forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === v)); $$('button', box).forEach((b) => b.addEventListener('click', () => { set(b.dataset.v); onpick(b.dataset.v); })); set(value); return set; };
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
