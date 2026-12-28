import { moreFunctions } from './functions.js';
/* Everything drawn on the page: text, tables, charts, the workbook grid and the slides. Values are always set as text. */
export const h = (tag, a = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(a || {})) { if (v == null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v); else e.setAttribute(k, v === true ? '' : v); } e.append(...kids.flat().filter((x) => x != null)); return e; };
const NS = 'http://www.w3.org/2000/svg';
const s = (tag, a = {}, ...kids) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(a)) if (v != null) e.setAttribute(k, v); e.append(...kids); return e; };
const nf = (v, d) => v.toLocaleString('en-GB', { maximumFractionDigits: d });
export const short = (v, u = '') => { if (v == null) return '–'; const a = Math.abs(v), t = u === '%' ? nf(v, 1) : a >= 1e6 ? nf(v / 1e6, 2) + 'M' : a >= 1e4 ? nf(v / 1e3, 0) + 'k' : nf(v, a < 100 ? 2 : 0); return u === '€' ? (v < 0 ? '-€' + t.slice(1) : '€' + t) : t + (u === '%' ? '%' : u ? ' ' + u : ''); };

// ---- text
function inline(t) { return t.split(/(\*\*.+?\*\*|`[^`]+`)/g).filter(Boolean).map((p) => p.startsWith('**') && p.length > 4 ? h('b', {}, p.slice(2, -2)) : p.startsWith('`') && p.length > 2 ? h('code', {}, p.slice(1, -1)) : p); }
export function markdown(text) {
  const out = [], L = text.split('\n');
  for (let i = 0; i < L.length; i++) {
    const l = L[i], t = l.trim(); if (!t) continue;
    if (t.startsWith('```')) { const b = []; while (++i < L.length && !L[i].trim().startsWith('```')) b.push(L[i]); out.push(h('pre', {}, b.join('\n'))); continue; }
    if (t.startsWith('|')) { const b = [t]; while (i + 1 < L.length && L[i + 1].trim().startsWith('|')) b.push(L[++i].trim()); const rows = b.map((r) => r.replace(/^\||\|$/g, '').split('|').map((c) => c.trim())).filter((r) => !r.every((c) => /^:?-{2,}:?$/.test(c))); if (rows.length) out.push(table(rows[0], rows.slice(1))); continue; }
    const hd = t.match(/^#{1,4}\s+(.*)/); if (hd) { out.push(h('h4', {}, ...inline(hd[1]))); continue; }
    if (/^-{3,}$/.test(t)) continue;
    const li = t.match(/^([-•*]|\d+[.)])\s+(.*)/);
    if (li) { const tag = /\d/.test(li[1]) ? 'OL' : 'UL'; let u = out[out.length - 1]; if (u?.tagName !== tag) out.push(u = h(tag.toLowerCase(), tag === 'OL' ? { start: parseInt(li[1]) } : {})); u.append(h('li', {}, ...inline(li[2]))); continue; }
    out.push(h('p', {}, ...inline(t)));
  }
  return out;
}
const isNum = (v) => typeof v === 'number' || /^[-+–]?[€$]?\s?[\d.,\s]+\s?(%|€|k|M|pts?)?$/.test(String(v).trim()) && /\d/.test(v);
export function table(cols, rows, o = {}) {
  const right = cols.map((_, i) => rows.length && rows.every((r) => r[i] == null || r[i] === '' || r[i] === '–' || isNum(r[i]))), plain = cols.map((c) => /store|code|ticket$|card|retek|year|_id$|week/i.test(c));
  const f = (v, i) => v == null ? '' : typeof v === 'number' ? (plain[i] ? String(v) : nf(v, Math.abs(v) >= 1000 ? 0 : 3)) : String(v);
  const el = h('table', {}, h('thead', {}, h('tr', {}, cols.map((c, i) => h('th', { class: right[i] && 'r' }, c)))), h('tbody', {}, rows.map((r) => h('tr', {}, cols.map((_, i) => h('td', { class: right[i] && 'r' }, ...inline(f(r[i], i))))))));
  const copy = h('button', { type: 'button', class: 'mini', onclick: async (e) => { const t = [cols, ...rows].map((r) => r.map((v) => v == null ? '' : String(v).replace(/\*\*/g, '')).join('\t')).join('\n'), b = e.currentTarget; try { await navigator.clipboard.writeText(t); b.textContent = 'Copied'; } catch { b.textContent = 'Copy refused'; } setTimeout(() => { b.textContent = 'Copy'; }, 1500); } }, 'Copy');
  return h('figure', {}, h('figcaption', {}, h('b', {}, o.title || ''), copy), h('div', { class: 'scroll' }, el), o.note || o.total > rows.length ? h('p', { class: 'note' }, [o.total > rows.length ? `First ${rows.length} of ${nf(o.total, 0)} rows.` : '', o.note].filter(Boolean).join(' ')) : null);
}

// ---- charts
const PAL = ['var(--c1)', 'var(--c2)', 'var(--c3)', 'var(--c4)', 'var(--c5)', 'var(--c6)'];
const colour = (i, n) => n === 2 && i === 0 ? 'var(--c0)' : PAL[n === 2 ? 0 : i % 6];   // two series: the first is the comparison, in grey
const nice = (m) => { const p = 10 ** Math.floor(Math.log10(m || 1)), k = m / p; return (k <= 1 ? 1 : k <= 2 ? 2 : k <= 2.5 ? 2.5 : k <= 5 ? 5 : 10) * p; };
export function chart(d) {
  const box = h('div', { class: 'plot' }), many = d.series.length, fig = h('figure', {}, h('figcaption', {}, h('b', {}, d.title || '')), many > 1 ? h('div', { class: 'legend' }, d.series.map((q, i) => h('span', {}, h('i', { style: { background: colour(i, many) } }), q.name))) : null, box, d.note ? h('p', { class: 'note' }, d.note) : null);
  const draw = () => { const w = box.clientWidth; if (w) box.replaceChildren(d.kind === 'line' ? line(d, w) : bars(d, w)); };
  new ResizeObserver(draw).observe(box); return fig;
}
function bars(d, w) {
  const n = d.x.length, m = d.series.length, all = d.series.flatMap((q) => q.values.map((v) => v || 0)), hi = Math.max(0, ...all), lo = Math.min(0, ...all), lab = Math.min(w * .36, 8 + 7 * Math.max(...d.x.map((t) => t.length))), bh = m > 1 ? 13 : 18, rh = m * bh + 10, pad = 74, W = w - lab - pad - (lo < 0 ? 60 : 0), x = (v) => lab + (lo < 0 ? 60 : 0) + (v - lo) / (hi - lo || 1) * W, g = s('svg', { width: w, height: n * rh + 4, role: 'img' });
  d.x.forEach((t, i) => { const max = Math.floor(lab / 7); g.append(s('text', { x: lab - 8, y: i * rh + rh / 2 + 1, 'text-anchor': 'end', 'dominant-baseline': 'middle' }, t.length > max ? t.slice(0, max - 1) + '…' : t)); d.series.forEach((q, j) => { const v = q.values[i]; if (v == null) return; const a = x(Math.min(0, v)), b = x(Math.max(0, v)); g.append(s('rect', { x: a, y: i * rh + 4 + j * bh, width: Math.max(1, b - a), height: bh - 2, rx: 2, fill: colour(j, m) }, s('title', {}, `${t}, ${q.name}: ${short(v, d.unit)}`)), s('text', { x: v < 0 ? a - 5 : b + 5, y: i * rh + 4 + j * bh + bh / 2, 'text-anchor': v < 0 ? 'end' : 'start', 'dominant-baseline': 'middle', class: 'val' }, short(v, d.unit))); }); });
  return g;
}
function line(d, w) {
  const H = 240, L = 56, B = 24, n = d.x.length, all = d.series.flatMap((q) => q.values.filter((v) => v != null)), max = nice(Math.max(0, ...all)), min = Math.min(0, ...all) < 0 ? -nice(-Math.min(...all)) : 0, x = (i) => L + 6 + (n > 1 ? i / (n - 1) : .5) * (w - L - 20), y = (v) => 10 + (max - v) / (max - min || 1) * (H - B - 14), g = s('svg', { width: w, height: H, role: 'img' });
  for (let k = 0; k <= 4; k++) { const v = min + (max - min) * k / 4; g.append(s('line', { x1: L, x2: w - 8, y1: y(v), y2: y(v), class: 'grid' }), s('text', { x: L - 6, y: y(v), 'text-anchor': 'end', 'dominant-baseline': 'middle' }, short(v, d.unit))); }
  const step = Math.ceil(n / Math.max(2, Math.floor((w - L) / 76))); d.x.forEach((t, i) => { if (i % step === 0) g.append(s('text', { x: x(i), y: H - 6, 'text-anchor': i === 0 ? 'start' : 'middle' }, t.slice(0, 11))); });
  d.series.forEach((q, j) => { let p = '', pen = false; q.values.forEach((v, i) => { if (v == null) { pen = false; return; } p += `${pen ? 'L' : 'M'}${x(i)},${y(v)}`; pen = true; }); g.append(s('path', { d: p, fill: 'none', stroke: colour(j, d.series.length), 'stroke-width': 2 })); q.values.forEach((v, i) => { if (v != null) g.append(s('circle', { cx: x(i), cy: y(v), r: n > 40 ? 5 : 3, fill: colour(j, d.series.length), opacity: n > 40 ? 0 : 1 }, s('title', {}, `${d.x[i]}, ${q.name}: ${short(v, d.unit)}`))); }); });
  return g;
}

// ---- workbook: formulas are computed here, so what is shown is always live
const A = (n) => { let t = ''; while (n > 0) { t = String.fromCharCode(65 + (n - 1) % 26) + t; n = Math.floor((n - 1) / 26); } return t; };
export function compute(book) {
  const FP = window.FormulaParser, memo = new Map(), busy = new Set(), by = Object.fromEntries(book.map((q) => [q.name.toLowerCase(), q])); let errors = [];
  const val = (sheet, row, col) => {
    const S = by[String(sheet).toLowerCase()], ref = A(col) + row, c = S?.cells[ref]; if (!c) return null; if (!c.f) return c.v;
    const key = S.name + '!' + ref; if (memo.has(key)) return memo.get(key); if (busy.has(key)) throw FP.FormulaError.REF; busy.add(key); let v;
    const text = c.f.slice(1).replace(/"[^"]*"|'[^']*'|\$|_xlfn\.|_xlws\./g, (q) => q[0] === '"' || q[0] === "'" ? q : ''), lack = [...text.replace(/"[^"]*"/g, '').matchAll(/([A-Za-z_][A-Za-z0-9_.]*)\(/g)].map((m) => m[1].toUpperCase()).filter((q) => !can.has(q));
    if (lack.length) { unknown.add(lack[0]); memo.set(key, c.v ?? 'in Excel'); busy.delete(key); return c.v ?? 'in Excel'; }
    try { v = P.parse(text, { sheet: S.name, row, col }); if (Array.isArray(v)) v = v[0]?.[0] ?? null; if (v && typeof v === 'object' && !(v instanceof Date)) v = String(v.name || v._error || v); if (v === '#NAME?' && c.v != null) v = c.v; } catch (e) { v = /NAME|not implemented|function/i.test(String(e.message || e)) && c.v != null ? c.v : String(e._error || e.name || '#ERROR!'); if (!v.startsWith?.('#') && c.v == null) v = '#ERROR!'; }
    busy.delete(key); if (typeof v === 'number' && !isFinite(v)) v = '#NUM!'; memo.set(key, v); if (typeof v === 'string' && /^#(REF|DIV|NAME|VALUE|N\/A|NUM|NULL|ERROR)/.test(v)) errors.push(`${key} ${c.f} = ${v}`); return v; };
  const unknown = new Set(), P = new FP({ functions: moreFunctions(FP.FormulaError), onCell: ({ sheet, row, col }) => val(sheet, row, col), onRange: ({ sheet, from, to }) => { const S = by[String(sheet).toLowerCase()], out = []; for (let r = from.row; r <= Math.min(to.row, S?.all_rows ?? 0); r++) { const l = []; for (let c = from.col; c <= Math.min(to.col, S?.all_cols ?? 0); c++) l.push(val(sheet, r, c)); out.push(l); } return out.length ? out : [[null]]; } });
  const can = new Set(P.supportedFunctions().map((q) => q.toUpperCase()));
  let n = 0; for (const S of book) { S.partial = S.all_rows > S.rows || S.all_cols > S.cols; for (const [ref, c] of Object.entries(S.cells)) if (c.f) { n++; const m = ref.match(/([A-Z]+)(\d+)/); let col = 0; for (const x of m[1]) col = col * 26 + x.charCodeAt(0) - 64; c.r = S.partial && c.v != null ? c.v : val(S.name, +m[2], col); } }
  return { formulas: n, errors, unknown: [...unknown] };
}
export const shown = (c) => { let v = c.f ? c.r ?? c.v : c.v; if (v == null) return ''; if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE'; if (typeof v !== 'number') return String(v); try { return window.SSF.format(c.n || 'General', v); } catch { return nf(v, 2); } };
export function diffBooks(a, b) { const out = {}; if (!a) return out; for (const S of b) { const P = a.find((q) => q.name === S.name), set = out[S.name] = new Set(); for (const [k, c] of Object.entries(S.cells)) { const o = P?.cells[k]; if (!o || (o.f || '') !== (c.f || '') || shown(o) !== shown(c)) set.add(k); } } return out; }
export function grid(S, changed, onEdit) {
  const span = {}, hide = new Set(), num = (t) => { const m = t.match(/([A-Z]+)(\d+)/); let c = 0; for (const x of m[1]) c = c * 26 + x.charCodeAt(0) - 64; return [+m[2], c]; };
  for (const m of S.merged) { const [a, b] = m.split(':').map(num); if (!b || b[0] > S.rows || b[1] > S.cols) continue; span[A(a[1]) + a[0]] = [b[0] - a[0] + 1, b[1] - a[1] + 1]; for (let r = a[0]; r <= b[0]; r++) for (let c = a[1]; c <= b[1]; c++) if (r !== a[0] || c !== a[1]) hide.add(A(c) + r); }
  const R = Math.max(S.rows + 5, 20), C = Math.max(S.cols + 2, 8), body = h('tbody');
  for (let r = 1; r <= R; r++) { const tr = h('tr', {}, h('th', {}, String(r))); for (let c = 1; c <= C; c++) { const k = A(c) + r; if (hide.has(k)) continue; const q = S.cells[k] || {}, v = q.f ? q.r ?? q.v : q.v, td = h('td', { 'data-k': k, class: [changed?.has(k) && 'new', (q.a === 'right' || !q.a && typeof v === 'number') && 'r', q.a === 'center' && 'mid', q.b && 'b', typeof v === 'string' && v.startsWith('#') && q.f && 'bad'].filter(Boolean).join(' ') || null, title: q.f || null, colspan: span[k]?.[1], rowspan: span[k]?.[0], style: { background: q.g || null, color: q.c || (q.g ? '#111' : null) } }, shown(q)); tr.append(td); } body.append(tr); }
  const bar = h('div', { class: 'fx' }, h('span', {}, ''), h('input', { id: 'fx', 'aria-label': 'Cell content', autocomplete: 'off', spellcheck: 'false' })), inp = bar.lastChild; let at = null, was = '';
  const pick = (td) => { if (!td?.dataset.k) return; at?.classList.remove('at'); at = td; td.classList.add('at'); const q = S.cells[td.dataset.k] || {}; bar.firstChild.textContent = td.dataset.k; inp.value = was = q.f || (typeof q.v === 'number' && q.n && /[ymdh]/i.test(q.n) && !/[#0]/.test(q.n) ? shown(q) : q.v ?? ''); };
  const save = () => { if (at && inp.value !== String(was)) { was = inp.value; onEdit(S.name, at.dataset.k, inp.value); } };
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); save(); } if (e.key === 'Escape') inp.value = was; });
  const t = h('table', { class: 'grid', onclick: (e) => pick(e.target.closest('td')), ondblclick: () => inp.focus() }, h('colgroup', {}, h('col', { style: { width: '42px' } }), Array.from({ length: C }, (_, i) => h('col', { style: { width: Math.max(48, Math.min(320, (S.widths[i] || 10) * 7.4)) + 'px' } }))), h('thead', {}, h('tr', {}, h('th'), Array.from({ length: C }, (_, i) => h('th', {}, A(i + 1))))), body);
  return h('div', { class: 'sheet' }, bar, h('div', { class: 'scroll both' }, t), S.partial ? h('p', { class: 'note' }, `Showing ${S.rows} of ${nf(S.all_rows, 0)} rows and ${S.cols} of ${S.all_cols} columns. The file holds them all.`) : null);
}

// ---- slides
export function slides(D) {
  const wrap = h('div', { class: 'slides' });
  D.slides.forEach((sl, n) => { const page = h('div', { class: 'slide', style: { width: D.w + 'px', height: D.h + 'px' } });
    for (const o of sl.shapes) { const e = h('div', { class: 'sh', style: { left: o.x + 'px', top: o.y + 'px', width: o.w + 'px', height: o.h + 'px', background: o.fill || null } });
      const al = (a) => /RIGHT/.test(a) ? 'right' : /CENTER/.test(a) ? 'center' : 'left';
      if (o.text) for (const p of o.text) e.append(h('p', { style: { textAlign: al(p.a) } }, p.runs.length ? p.runs.map((r) => h('span', { style: { fontSize: (r.s || 14) + 'px', fontWeight: r.b ? 700 : 400, color: r.c || null, fontFamily: r.f ? `"${r.f.replace(/[^\w .-]/g, '')}", Arial, sans-serif` : null } }, r.t)) : h('br')));
      if (o.table) e.append(h('table', { style: { width: o.w + 'px' } }, h('colgroup', {}, o.cols.map((c) => h('col', { style: { width: c + 'px' } }))), o.table.map((r, i) => h('tr', { style: { height: o.rh[i] + 'px' } }, r.map((c) => h('td', { style: { fontSize: c.s + 'px', fontWeight: c.b ? 700 : 400, background: c.fill || null, color: c.c || null, textAlign: al(c.a) } }, c.t))))));
      if (o.img) e.append(h('img', { src: o.img, alt: '' }));
      if (o.chart) e.append(slideChart(o.chart, o.w, o.h));
      page.append(e); }
    const fit = h('div', { class: 'fit' }, page); new ResizeObserver(() => { const k = fit.clientWidth / D.w; page.style.transform = `scale(${k})`; fit.style.height = D.h * k + 'px'; }).observe(fit); wrap.append(h('div', {}, fit, h('span', { class: 'note' }, `Slide ${n + 1}`))); });
  return wrap;
}
const HEX = ['#9B2C6B', '#D9691F', '#0F8A72', '#3F63C9', '#A8790A', '#7A4FB5'];
function slideChart(c, w, H) {
  const g = s('svg', { width: w, height: H }), n = c.cats.length, m = c.series.length, col = (i) => m === 2 && i === 0 ? '#9CA3AF' : HEX[m === 2 ? 0 : i % 6], all = c.series.flatMap((q) => q.values.map((v) => v || 0)), T = m > 1 ? 24 : 6;
  if (/PIE|DOUGHNUT/.test(c.type)) { const v = c.series[0]?.values || [], sum = v.reduce((a, b) => a + (b || 0), 0) || 1, r = Math.min(w * .25, H * .38); let a = -Math.PI / 2; v.forEach((q, i) => { const b = a + (q || 0) / sum * Math.PI * 1.9999, P = (t) => `${w * .33 + r * Math.cos(t)},${H / 2 + r * Math.sin(t)}`; g.append(s('path', { d: `M${P(a)}A${r},${r} 0 ${b - a > Math.PI ? 1 : 0} 1 ${P(b)}`, fill: 'none', stroke: HEX[i % 6], 'stroke-width': r * .45 }), s('text', { x: w * .7, y: H / 2 + (i - v.length / 2) * 17 + 12, 'font-size': 11 }, `${c.cats[i]}  ${nf(q / sum * 100, 1)}%`)); a = b; }); return g; }
  if (m > 1) c.series.forEach((q, i) => g.append(s('rect', { x: 10 + i * w / m, y: 4, width: 9, height: 9, fill: col(i) }), s('text', { x: 24 + i * w / m, y: 13, 'font-size': 11 }, String(q.name).slice(0, 24))));
  const stacked = /STACKED/.test(c.type), hi = Math.max(1e-9, ...(stacked ? c.cats.map((_, i) => c.series.reduce((a, q) => a + Math.max(0, q.values[i] || 0), 0)) : all)), lo = Math.min(0, ...all), sp = hi - lo;
  if (/^BAR/.test(c.type)) { const L = w * .3, rh = (H - T) / n, x = (v) => L + (v - lo) / sp * (w - L - 50); c.cats.forEach((t, i) => { g.append(s('text', { x: L - 6, y: T + i * rh + rh / 2 + 4, 'text-anchor': 'end', 'font-size': 11 }, t.slice(0, 26))); c.series.forEach((q, j) => { const v = q.values[i] || 0, b = rh * .7 / m; g.append(s('rect', { x: x(Math.min(0, v)), y: T + i * rh + rh * .15 + j * b, width: Math.abs(x(v) - x(0)), height: b, fill: col(j) }), s('text', { x: x(Math.max(0, v)) + 4, y: T + i * rh + rh * .15 + (j + .5) * b + 3.5, 'font-size': 10 }, short(v))); }); }); return g; }
  const B = 20, y = (v) => T + 12 + (hi - v) / sp * (H - T - B - 12), cw = w / n; c.cats.forEach((t, i) => { if (i % Math.ceil(n / 12) === 0) g.append(s('text', { x: i * cw + cw / 2, y: H - 5, 'text-anchor': 'middle', 'font-size': 11 }, t.slice(0, 16))); });
  if (/LINE/.test(c.type)) c.series.forEach((q, j) => g.append(s('polyline', { points: q.values.map((v, i) => v == null ? '' : `${i * cw + cw / 2},${y(v)}`).join(' '), fill: 'none', stroke: col(j), 'stroke-width': 2.5 })));
  else c.cats.forEach((_, i) => { let base = 0; c.series.forEach((q, j) => { const v = q.values[i] || 0, b = stacked ? cw * .62 : cw * .7 / m, X = i * cw + (stacked ? cw * .19 : cw * .15 + j * b), a = stacked ? base : 0; g.append(s('rect', { x: X, y: Math.min(y(a), y(a + v)), width: b, height: Math.max(.5, Math.abs(y(a) - y(a + v))), fill: col(j) })); if (!stacked && n * m <= 26) g.append(s('text', { x: X + b / 2, y: y(Math.max(0, v)) - 4, 'text-anchor': 'middle', 'font-size': 10 }, short(v))); base += v; }); });
  return g;
}
