/* Three chart forms, drawn at the size of their box and redrawn when it changes. */
import { h, svgEl, showTip, hideTip, eurS } from './core.js';

const seen = new WeakMap();
function live(box, draw) {   // one observer per box, always running the latest draw
  const first = !seen.has(box); seen.set(box, draw);
  if (first) new ResizeObserver(() => { if (box.clientWidth) seen.get(box)(); }).observe(box);
  if (box.clientWidth) draw();
}
function nice(max) { if (!(max > 0)) return 1; const p = 10 ** Math.floor(Math.log10(max)); for (const m of [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * p >= max) return m * p; return 10 * p; }
const text = (x, y, s, a = {}) => { const t = svgEl('text', { x, y, ...a }); t.textContent = s; return t; };
const frame = (box, label) => { const W = Math.max(280, box.clientWidth), H = box.clientHeight || 260; return [W, H, svgEl('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': label, tabindex: 0 })]; };
const ticks = (max) => { const n = { 1: 4, 2: 4, 2.5: 5, 4: 4, 5: 5, 8: 4 }[+(max / 10 ** Math.floor(Math.log10(max))).toFixed(1)] || 3; return Array.from({ length: n + 1 }, (_, i) => max * i / n); };
const axis = (v) => v >= 1e6 ? '€' + +(v / 1e6).toFixed(2) + 'M' : v >= 1e3 ? '€' + Math.round(v / 1e3) + 'k' : '€' + Math.round(v);

/** Columns, with an optional line for the comparison. rows: [{x, v, ref, tip, hot}] */
export function columns(box, rows, o = {}) {
  live(box, () => {
    const [W, H, svg] = frame(box, o.label), m = { l: 52, r: 4, t: 14, b: 28 }, iw = W - m.l - m.r, ih = H - m.t - m.b;
    const max = nice(Math.max(...rows.map((r) => Math.max(r.v || 0, r.ref || 0)), 1)), bw = iw / rows.length, Y = (v) => m.t + ih - v / max * ih, fmt = o.fmt || axis;
    for (const v of ticks(max)) svg.append(svgEl('line', { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v), class: v ? 'grid' : 'base' }), text(m.l - 8, Y(v) + 4, fmt(v), { 'text-anchor': 'end' }));
    const step = Math.ceil(rows.length / Math.max(2, Math.floor(iw / (o.gap || 58)))), gap = Math.min(bw * .28, 10), marks = [];
    rows.forEach((r, i) => {
      const x = m.l + i * bw, top = Y(Math.max(0, r.v || 0)), hgt = Y(0) - top, w = Math.max(1, bw - Math.max(gap, bw > 4 ? 2 : 0)), rad = Math.min(4, w / 2, hgt);
      if (r.v == null) svg.append(svgEl('rect', { x: x + (bw - w) / 2, y: m.t, width: w, height: ih, class: 'void' }));
      else marks[i] = svg.appendChild(svgEl('path', { d: `M${x + (bw - w) / 2},${Y(0)}v${-(hgt - rad)}q0,${-rad} ${rad},${-rad}h${w - 2 * rad}q${rad},0 ${rad},${rad}v${hgt - rad}z`, class: r.hot ? 'mark hot' : 'mark' }));
      if (o.values && bw > 58 && hgt > 30) svg.append(text(x + bw / 2, Y(0) - 10, eurS(r.v), { 'text-anchor': 'middle', class: 'lab' }));
      if (r.x && (o.allx || i % step === 0)) svg.append(text(x + bw / 2, H - 8, bw < 46 && /^\w{3} \d+$/.test(r.x) ? r.x[0] + r.x.slice(3) : r.x, { 'text-anchor': 'middle' }));
    });
    let run = []; const flush = () => { if (run.length > 1) svg.append(svgEl('polyline', { points: run.join(' '), class: 'ref' })); else if (run.length) { const [cx, cy] = run[0].split(','); svg.append(svgEl('circle', { cx, cy, r: 3, class: 'refdot' })); } run = []; };
    rows.forEach((r, i) => { if (r.ref) run.push(`${m.l + i * bw + bw / 2},${Y(r.ref)}`); else flush(); }); flush();
    hover(svg, rows, (i) => m.l + i * bw + bw / 2, { x: m.l, y: m.t, width: iw, height: ih }, (i) => rows[i].tip, (i, on) => marks[i]?.classList.toggle('on', on));
    if (o.onpick) svg.addEventListener('click', (e) => { const i = pick(svg, e, rows.length, m.l, bw); if (rows[i]) o.onpick(rows[i], i); });
    box.replaceChildren(svg);
  });
}
const pick = (svg, e, n, l, bw) => { const r = svg.getBoundingClientRect(); return Math.max(0, Math.min(n - 1, Math.floor((e.clientX - r.left - l) / bw))); };

/** Pointer and arrow keys move over the same positions and show the same text. */
function hover(svg, rows, X, area, say, mark) {
  const hit = svgEl('rect', { ...area, fill: 'transparent' }); svg.append(hit);
  let cur = -1;
  const set = (i, e) => { if (cur >= 0) mark?.(cur, false); cur = i; if (i < 0) { hideTip(); return; } mark?.(i, true); if (say(i)) showTip(e, say(i)); };
  hit.addEventListener('pointermove', (e) => { const r = svg.getBoundingClientRect(), x = e.clientX - r.left; let b = 0; for (let i = 1; i < rows.length; i++) if (Math.abs(X(i) - x) < Math.abs(X(b) - x)) b = i; set(b, e); });
  hit.addEventListener('pointerleave', () => set(-1));
  svg.addEventListener('blur', () => set(-1));
  svg.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); const i = Math.max(0, Math.min(rows.length - 1, cur + d)), r = svg.getBoundingClientRect(); set(i, { clientX: r.left + X(i), clientY: r.top + area.y + 30 }); });
}

/** Stacked columns with a comparison line. keys: [[key, class]] */
export function stacked(box, rows, keys, o = {}) {
  live(box, () => {
    const [W, H, svg] = frame(box, o.label), m = { l: 52, r: 4, t: 14, b: 28 }, iw = W - m.l - m.r, ih = H - m.t - m.b;
    const sum = (r) => keys.reduce((a, [k]) => a + (r[k] || 0), 0), max = nice(Math.max(...rows.map((r) => Math.max(sum(r), r.ref || 0)), 1)), bw = iw / rows.length, Y = (v) => m.t + ih - v / max * ih;
    for (const v of ticks(max)) svg.append(svgEl('line', { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v), class: v ? 'grid' : 'base' }), text(m.l - 8, Y(v) + 4, axis(v), { 'text-anchor': 'end' }));
    rows.forEach((r, i) => {
      let acc = 0; for (const [k, cls] of keys) { const v = r[k] || 0; if (!v) continue; const y1 = Y(acc + v), y0 = Y(acc); svg.append(svgEl('rect', { x: m.l + i * bw + bw * .18, y: y1, width: bw * .64, height: Math.max(1, y0 - y1 - 2), rx: 2, class: cls })); acc += v; }
      svg.append(text(m.l + i * bw + bw / 2, H - 8, bw > 34 ? r.x : r.x[0], { 'text-anchor': 'middle' }));
    });
    const pts = rows.map((r, i) => r.ref ? `${m.l + i * bw + bw / 2},${Y(r.ref)}` : null).filter(Boolean); if (pts.length > 1) svg.append(svgEl('polyline', { points: pts.join(' '), class: 'ref' }));
    hover(svg, rows, (i) => m.l + i * bw + bw / 2, { x: m.l, y: m.t, width: iw, height: ih }, (i) => rows[i].tip);
    box.replaceChildren(svg);
  });
}

/** One line with a tinted area. pts: [[x, y]], marks: [[x, label]], xticks: [[x, label]] */
export function curve(box, pts, o) {
  live(box, () => {
    const [W, H, svg] = frame(box, o.label), m = { l: 44, r: 16, t: 18, b: 28 }, x0 = pts[0][0], x1 = pts[pts.length - 1][0], ymax = o.ymax;
    const X = (x) => m.l + (x - x0) / (x1 - x0) * (W - m.l - m.r), Y = (y) => m.t + (1 - y / ymax) * (H - m.t - m.b);
    for (const f of [0, .25, .5, .75, 1]) svg.append(svgEl('line', { x1: m.l, x2: W - m.r, y1: Y(ymax * f), y2: Y(ymax * f), class: f ? 'grid' : 'base' }), text(m.l - 8, Y(ymax * f) + 4, o.yfmt(ymax * f), { 'text-anchor': 'end' }));
    const P = pts.map((p) => X(p[0]) + ',' + Y(p[1])).join(' ');
    svg.append(svgEl('polygon', { points: `${X(x0)},${Y(0)} ${P} ${X(x1)},${Y(0)}`, class: 'area' }), svgEl('polyline', { points: P, class: 'line' }));
    for (const [x, s] of o.xticks) svg.append(text(X(x), H - 6, s, { 'text-anchor': 'middle' }));
    for (const [x, s] of o.marks || []) { const p = pts.find((q) => q[0] === x); if (p) svg.append(svgEl('circle', { cx: X(x), cy: Y(p[1]), r: 5, class: 'dot' }), X(x) - m.l < 110 ? text(X(x) + 9, Y(p[1]) + 16, s, { class: 'note' }) : text(X(x) - 9, Y(p[1]) - 10, s, { 'text-anchor': 'end', class: 'note' })); }
    const cross = svg.appendChild(svgEl('line', { y1: m.t, y2: H - m.b, class: 'cross', opacity: 0 }));
    hover(svg, pts, (i) => X(pts[i][0]), { x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b }, (i) => o.say(pts[i]), (i, on) => { cross.setAttribute('x1', X(pts[i][0])); cross.setAttribute('x2', X(pts[i][0])); cross.setAttribute('opacity', on ? 1 : 0); });
    box.replaceChildren(svg);
  });
}

/** Tiny trend for a table cell. */
export function spark(vals, i) {
  const v = vals.slice(Math.max(0, i - 11), i + 1).map((x) => x || 0), max = Math.max(...v, 1), W = 84, H = 24, w = W / v.length, svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, class: 'spark', 'aria-hidden': 'true' });
  v.forEach((x, n) => { const b = Math.max(1, x / max * H); svg.append(svgEl('rect', { x: n * w + 1, y: H - b, width: w - 2, height: b, rx: 1, class: n === v.length - 1 ? 'now' : '' })); });
  return svg;
}
/** Gains and losses around a centre line. rows: [{k, d, sub}] */
export function movers(box, rows, onpick) {
  const max = Math.max(...rows.map((r) => Math.abs(r.d)), 1);
  box.replaceChildren(...rows.map((r) => { const el = h(onpick ? 'button' : 'div', { class: 'mv ' + (r.d >= 0 ? 'g' : 'l'), type: onpick ? 'button' : null }, h('span', { class: 'mk' }, r.k), h('span', { class: 'mt' }, h('i', { style: `width:${Math.abs(r.d) / max * 50}%` })), h('span', { class: 'md' }, h('b', {}, (r.d >= 0 ? '+' : '') + eurS(r.d)), h('small', {}, r.sub))); if (onpick) el.addEventListener('click', () => onpick(r)); return el; }));
}
