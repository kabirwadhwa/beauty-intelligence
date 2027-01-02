/* One page template and one table for every section, so they all read the same way:
   title and period, one sentence, controls, up to four figures, one main chart, what to do, the table, how it is worked out. */
import { $, h, kpi, save, nf, ASK } from './core.js';
import { sendAsk } from './views/ask.js';

export const askButton = (q, label = `${ASK} about this`) => h('button', { type: 'button', class: 'ghost ask', onclick: () => sendAsk(typeof q === 'function' ? q() : q) }, label);

/** Builds the frame once. Call set() with the parts that change; a part never given stays hidden. */
export function page(id, title, tabs) {
  const box = $('#v-' + id), slot = (cls, tag = 'section') => h(tag, { class: cls, hidden: true });
  const S = { period: slot('period', 'p'), ask: slot('asks', 'div'), say: slot('lead', 'p'), tools: slot('tools', 'div'), kpis: slot('figs', 'div'), chart: slot('chart', 'figure'), charts: slot('more'), todo: slot('todo'), more: slot('more'), table: slot('tablebox'), after: slot('more'), how: slot('how', 'details') };
  box.replaceChildren(h('header', { class: 'head' }, h('div', {}, h('h1', {}, title), S.period), S.ask),
    tabs ? h('nav', { class: 'tabs', 'aria-label': title + ' pages' }, ...tabs.map(([v, l]) => h('a', { href: '#' + v, 'aria-current': v === id ? 'page' : null }, l))) : '', S.say, S.tools, S.kpis, S.chart, S.charts, S.todo, S.more, S.table, S.after, S.how);
  const fig = h('div', { class: 'fig' }), cap = h('figcaption', {}); S.chart.append(cap, fig);
  const fill = {
    period: (v) => S.period.replaceChildren(v), say: (v) => S.say.replaceChildren(...[v].flat()), tools: (v) => S.tools.replaceChildren(...v), ask: (v) => S.ask.replaceChildren(askButton(v)),
    kpis: (v) => S.kpis.replaceChildren(...v.filter(Boolean).slice(0, 4).map((k) => kpi(...k))),
    chart: (v) => { caption(cap, v); fig.className = 'fig ' + (v.cls || ''); v.draw(fig); },
    todo: (v) => S.todo.replaceChildren(h('h2', {}, v.title || 'What to do'), h('ol', {}, ...v.rows.slice(0, v.max || 3).map((r) => h('li', {}, h('div', {}, h('b', {}, r.t), r.s ? h('span', {}, r.s) : null), r.v ? h('strong', {}, r.v) : h('i'), r.href ? h('a', { class: 'ghost', href: r.href, onclick: r.onclick }, r.go || 'Open') : r.ask ? askButton(r.ask, r.go || `${ASK}`) : null)))),
    charts: (v) => S.charts.replaceChildren(...v), more: (v) => S.more.replaceChildren(...v), after: (v) => S.after.replaceChildren(...v), table: () => { },
    how: (v) => S.how.replaceChildren(h('summary', {}, 'How this is worked out'), h('dl', {}, ...v.filter(Boolean).map(([a, b]) => h('div', {}, h('dt', {}, a), h('dd', {}, b))))),
  };
  return { box, table: S.table, set(parts) { for (const [k, v] of Object.entries(parts)) { const on = v != null && v !== false; S[k].hidden = !on; if (on) fill[k](v); } return this; } };
}
const caption = (el, v) => el.replaceChildren(h('b', {}, v.title), v.key ? h('span', { class: 'key' }, ...v.key.map(([c, l]) => h('span', {}, h('i', { class: c }), l))) : '', v.tools || '');
/** A second chart or a pair of charts, for the few pages that need one. */
export function chart(v) { const cap = h('figcaption', {}), fig = h('div', { class: v.bars ? 'bars' : 'fig ' + (v.cls || '') }); caption(cap, v); v.draw(fig); return h('figure', { class: 'chart' }, cap, fig, v.note ? h('p', { class: 'muted' }, v.note) : null); }
export const pair = (...kids) => h('div', { class: 'two' }, ...kids);
/** A row of choices where one is on. */
export function choice(label, items, value, pick) {
  const box = h('span', { class: 'seg', role: 'group', 'aria-label': label }, ...items.map(([v, l, off]) => h('button', { type: 'button', disabled: off, 'aria-pressed': String(v === value), onclick: () => { [...box.children].forEach((b, i) => b.setAttribute('aria-pressed', String(items[i][0] === v))); pick(v); } }, l))); return box;
}
export const select = (label, items, value, pick) => { const el = h('select', { 'aria-label': label, onchange: (e) => pick(e.target.value) }, ...items.map(([v, l]) => h('option', { value: v, selected: String(v) === String(value) }, l))); return el; };

/** The table used everywhere: search, filters, sorting, download, first rows then all, and a detail under the row that is opened.
    cols: [{k, l, n, f, raw, fixed}]. n = number, f = how to show it, raw = value for the download, fixed = no sorting. */
export function grid(box, o) {
  const V = { sort: o.sort, dir: o.dir ?? -1, q: '', f: {}, all: false, open: null, rows: [], cols: o.cols || [] }, N = o.show || 15;
  const count = h('p', { class: 'muted', 'aria-live': 'polite' }), thead = h('thead'), tbody = h('tbody'), more = h('button', { type: 'button', class: 'ghost', hidden: true, onclick: () => { V.all = true; draw(); } }), note = h('p', { class: 'muted note' });
  const q = o.search ? h('input', { type: 'search', placeholder: o.search, 'aria-label': o.search, oninput: (e) => { V.q = e.target.value.trim().toLowerCase(); V.all = false; draw(); } }) : null, extra = h('div', { class: 'row' });
  const filters = () => (o.filters || []).map((f) => select(f.label, [['', f.label], ...f.options], V.f[f.label] ?? '', (v) => { V.f[f.label] = v; V.all = false; draw(); }));
  const dl = o.file ? h('button', { type: 'button', class: 'ghost', onclick: () => save(typeof o.file === 'function' ? o.file() : o.file, [V.cols.filter((c) => c.l).map((c) => c.l), ...list().map((r) => V.cols.filter((c) => c.l).map((c) => c.raw ? c.raw(r) : r[c.k]))], count) }, 'Download') : null;
  box.hidden = false; const title = h('h2', {}, o.title || ''), tools = h('div', { class: 'tools' }, q, extra, dl, count); tools.hidden = !q && !dl && !(o.filters || o.tools);
  box.replaceChildren(title, tools, h('div', { class: 'scroll' }, h('table', { class: 'tbl stack' }, thead, tbody)), more, note);
  const opens = o.detail || o.onrow, text = (r) => (o.text ? o.text(r) : V.cols.map((c) => typeof r[c.k] === 'string' ? r[c.k] : '').join(' ')).toLowerCase();
  function list() {
    let rows = V.rows; if (V.q) rows = rows.filter((r) => text(r).includes(V.q));
    for (const f of o.filters || []) if (V.f[f.label]) rows = rows.filter((r) => f.test(r, V.f[f.label]));
    if (V.sort) rows = [...rows].sort((a, b) => { const x = a[V.sort], y = b[V.sort]; return x == null ? (y == null ? 0 : 1) : y == null ? -1 : (typeof x === 'string' ? x.localeCompare(y) : x - y) * V.dir; });
    return rows;
  }
  function draw() {
    const rows = list(), shown = V.all ? rows.slice(0, 1000) : rows.slice(0, N);
    count.textContent = rows.length ? `${nf.format(rows.length)} ${rows.length === 1 ? o.one || 'row' : o.many || 'rows'}` : o.empty || 'Nothing matches.';
    thead.replaceChildren(h('tr', {}, ...V.cols.map((c) => h('th', { class: c.n ? 'n' : null, title: c.t, 'aria-sort': V.sort === c.k ? (V.dir < 0 ? 'descending' : 'ascending') : null }, c.fixed ? c.l : h('button', { type: 'button', class: 'sort', onclick: () => { V.dir = V.sort === c.k ? -V.dir : c.n ? -1 : 1; V.sort = c.k; draw(); } }, c.l)))));
    tbody.replaceChildren(...shown.flatMap((r) => {
      const id = o.key ? r[o.key] : r, on = opens && (o.on ? o.on(r) : V.open === id);
      const tr = h('tr', { class: on ? 'on' : null }, ...V.cols.map((c, i) => { const v = c.f ? c.f(r) : r[c.k] ?? '—'; return h('td', { class: c.n ? 'n' : i ? null : 'cn', 'data-l': c.l }, i === 0 && opens ? h('button', { type: 'button', class: 'link', 'aria-expanded': o.detail ? String(!!on) : null, onclick: () => { if (o.onrow) return o.onrow(r); V.open = on ? null : id; draw(); } }, ...[v].flat()) : v); }));
      return on && o.detail ? [tr, h('tr', { class: 'detail' }, h('td', { colspan: V.cols.length, 'data-l': '' }, o.detail(r)))] : [tr];
    }));
    more.hidden = V.all || rows.length <= N; more.textContent = rows.length > 1000 ? 'Show the first 1,000' : `Show all ${nf.format(rows.length)}`; note.textContent = o.note || ''; note.hidden = !o.note;
  }
  const api = {
    set(rows, p = {}) { V.rows = rows; if (p.cols) V.cols = p.cols; if (p.sort !== undefined) { V.sort = p.sort; V.dir = p.dir ?? -1; } if ('open' in p) V.open = p.open; if (p.reset) { V.q = ''; V.f = {}; V.all = false; if (q) q.value = ''; } Object.assign(o, p.o); title.textContent = o.title || ''; extra.replaceChildren(...(o.tools || []), ...filters()); extra.hidden = !extra.children.length; draw(); return api; },
    query(s) { if (q) q.value = s; V.q = s.trim().toLowerCase(); draw(); }, filter(k, v) { V.f[k] = v; api.set(V.rows); }, draw, box };
  return api;
}
export const small = (a, b) => [a, h('small', {}, b)];
/** Yes only on the second press, for a delete that cannot be undone. */
export function twice(label, act) {
  const b = h('button', { type: 'button', class: 'del' }, label); let armed;
  b.addEventListener('click', () => { if (!armed) { armed = setTimeout(() => { armed = 0; b.textContent = label; }, 4000); b.textContent = 'Press again to ' + label.toLowerCase(); return; } clearTimeout(armed); b.disabled = true; act().catch(() => { armed = 0; b.disabled = false; b.textContent = 'Not deleted. Try again'; }); });
  return b;
}
