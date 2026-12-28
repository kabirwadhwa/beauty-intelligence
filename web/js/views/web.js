/* Website: Google Analytics 4, with a live refresh through the viewer's Supermetrics connector. */
import { h, chg, n0, nS, eur, eurS, pct, pctS, share, fdate, fdateY, wday, addD, today, brandName, nf } from '../core.js';
import { columns } from '../charts.js';
import { web } from '../data.js';
import { page, grid, small, choice } from '../ui.js';
import { TABS } from './crm.js';

const SM = 'Supermetrics Marketing Analytics', CHGRP = 'c_sessioncustomchannelgroup_7817555240', WE = { tab: 'ch' };
const cv = (tx, s) => s ? (tx / s * 100).toFixed(2) + '%' : '—';
let P, T;
export async function init() {
  P = page('marketing-web', 'Marketing', TABS); WE.W = await web(); if (!WE.W) { P.set({ say: 'No website data loaded yet.' }); return; }
  T = grid(P.table, { title: 'Breakdown', key: 'k', search: 'Search', file: () => `website_${WE.tab}.csv` });
  try { WE.mcp = await window.claude.use('mcp'); } catch { WE.mcp = null; }
  draw();
}
function draw(state) {
  const W = WE.W, d = W.daily, S = (k) => d.reduce((a, r) => a + (r[k] || 0), 0), t = { s: S('s'), tx: S('tx'), rev: S('rev') }, l = { s: S('s_ly'), tx: S('tx_ly'), rev: S('rev_ly') }, last = d.at(-1).d;
  const dS = pct(t.s, l.s), dC = pct(t.tx / t.s, l.tx / l.s), dA = pct(t.rev / t.tx, l.rev / l.tx), lead = [[dS, dS < 0 ? 'fewer visits' : 'more visits'], [dC, dC < 0 ? 'weaker conversion' : 'better conversion'], [dA, dA < 0 ? 'a smaller basket' : 'a bigger basket']].sort((a, b) => Math.abs(b[0]) - Math.abs(a[0]))[0][1];
  const ch = W.channels.filter((c) => c.rev_ly != null).sort((a, b) => (a.rev - a.rev_ly) - (b.rev - b.rev_ly)), B = W.brands.filter((r) => r.v >= 20000), k = (r) => r.v ? r.rev / r.v * 1000 : 0, med = B.map(k).sort((a, b) => a - b)[B.length >> 1], look = [...B].sort((a, b) => b.v * Math.max(0, med - k(b)) - a.v * Math.max(0, med - k(a)))[0];
  const st = h('span', { class: 'muted', role: 'status' }, state || `Data to ${fdateY(W.as_of)}.`), b = WE.mcp && h('button', { type: 'button', class: 'ghost', onclick: () => refresh(b, st) }, 'Refresh from Google Analytics');
  P.set({
    period: `${fdate(d[0].d)} – ${fdateY(last)}`, tools: [b, st].filter(Boolean), ask: 'Why are online sales down this season? Split traffic, conversion and basket by channel and brand against last year, and give me three things to fix.',
    say: `Online sales are ${pctS(pct(t.rev, l.rev))} on last year, mostly because of ${lead}.`,
    kpis: [['Online sales', eurS(t.rev), [chg(pct(t.rev, l.rev)), ' vs ', eurS(l.rev)]], ['Visits', nS(t.s), [chg(dS), ' vs ', nS(l.s)]], ['Conversion', cv(t.tx, t.s), 'last year ' + cv(l.tx, l.s)], ['Average order', '€' + (t.rev / t.tx).toFixed(0), [chg(dA), ' vs €' + (l.rev / l.tx).toFixed(0)]]],
    chart: { title: 'Online sales by day', key: [['k-ty', 'This year'], ['k-ly', 'Same weekday last year']], draw: (x) => columns(x, d.map((r) => ({ x: fdate(r.d), v: r.rev, ref: r.rev_ly, tip: `${wday(r.d)} ${fdate(r.d)}: ${eur(r.rev)} · ${nf.format(r.tx)} orders · ${nS(r.s)} visits${r.rev_ly ? ` · last year ${eur(r.rev_ly)} (${pctS(pct(r.rev, r.rev_ly))})` : ''}` })), { label: 'Daily online sales against the same weekday last year' }) },
    todo: { rows: [{ t: `Win back ${ch[0].ch} traffic`, s: `The biggest loss of all channels: visits ${pctS(pct(ch[0].s, ch[0].s_ly))}.`, v: eurS(ch[0].rev - ch[0].rev_ly), ask: `Online sales from ${ch[0].ch} fell against last year. Find out why: landing pages, devices, brands, dates.`, go: 'Ask KOR why' }, look && { t: `${brandName(look.b)} is looked at, not bought`, s: `${nS(look.v)} product views, €${k(look).toFixed(0)} of sales per 1,000 against €${med.toFixed(0)} for most brands. Check price and stock online.` }].filter(Boolean) },
    how: [['Source', 'Google Analytics 4 through Supermetrics. An order goes to the last click before it.'], ['Last year', 'Same weekdays of 2025. Channels use your own grouping.'], ['Against the tills', 'Google Analytics sees about two thirds of e-shop sales.'], ['Product views', 'They fell more than visits, so part of the drop may be tracking.']],
  });
  table();
}
function table() {
  const W = WE.W, tab = WE.tab, N = (k, l, f) => ({ k, l, n: 1, f: (r) => f(r[k]) }), D = (k, l) => ({ k, l, n: 1, f: (r) => r[k] == null ? '—' : chg(r[k]), raw: (r) => r[k] == null ? '' : r[k].toFixed(1) + '%' }), C = (k, l) => N(k, l, (v) => v == null ? '—' : (v * 100).toFixed(2) + '%');
  const V = {
    ch: [W.channels.map((c) => ({ k: c.ch, s: c.s, ds: pct(c.s, c.s_ly), cv: c.s ? c.tx / c.s : null, cl: c.s_ly ? c.tx_ly / c.s_ly : null, rev: c.rev, dr: pct(c.rev, c.rev_ly), gap: c.rev_ly == null ? null : c.rev - c.rev_ly })), [{ k: 'k', l: 'Channel' }, N('s', 'Visits', nS), D('ds', 'Change'), C('cv', 'Conversion'), C('cl', 'Last year'), N('rev', 'Sales', eurS), D('dr', 'Change '), N('gap', 'Difference', eurS)], 'channels'],
    br: [W.brands.filter((r) => r.v >= 20000).map((r) => ({ k: brandName(r.b), v: r.v, dv: r.v_ly ? pct(r.v, r.v_ly) : null, u: r.u, rev: r.rev, dr: r.rev_ly ? pct(r.rev, r.rev_ly) : null, per: r.rev / r.v * 1000 })), [{ k: 'k', l: 'Brand' }, N('v', 'Product views', nS), D('dv', 'Change'), N('u', 'Units', n0), N('rev', 'Sales', eurS), D('dr', 'Change '), N('per', '€ per 1,000 views', (v) => '€' + v.toFixed(0))], 'brands'],
    crm: [W.campaigns.map((c, i) => ({ k: c.name, i, ch: { email: 'Email', sms: 'SMS', push: 'Push', trigger: 'Automation' }[c.ch], s: c.s, tx: c.tx, rev: c.rev, ins: c.ins_rev, x: c.ins_rev && c.rev ? c.ins_rev / c.rev : null, d: c.ins_d })), [{ k: 'k', l: 'Campaign', f: (r) => small(r.k, [r.ch, r.d && 'sent ' + fdate(r.d)].filter(Boolean).join(' · ')) }, N('s', 'Visits', nS), N('tx', 'Orders', n0), N('rev', 'Sales, Google Analytics', eurS), N('ins', 'Sales, Insider', eurS), N('x', 'Insider ÷ Google', (v) => v == null ? '—' : v.toFixed(1) + '×')], 'campaigns'],
    dev: [W.devices.map((r) => ({ k: `${r.dev[0].toUpperCase() + r.dev.slice(1)}, ${r.vis}`, s: r.s, a: r.s ? r.atc / r.s : null, cv: r.s ? r.tx / r.s : null, rev: r.rev })), [{ k: 'k', l: 'Device and visitor' }, N('s', 'Visits', nS), N('a', 'Added to cart', (v) => share(v, 1)), C('cv', 'Conversion'), N('rev', 'Sales', eurS)], 'rows'],
    city: [W.cities.map((r) => ({ k: r.city, s: r.s, cv: r.s ? r.tx / r.s : null, rev: r.rev })), [{ k: 'k', l: 'City' }, N('s', 'Visits', nS), C('cv', 'Conversion'), N('rev', 'Sales', eurS)], 'cities'],
    mo: [(() => { const m = Object.fromEntries(W.monthly.map((r) => [r.m, r])), last = W.daily.at(-1).d; return W.monthly.map((r) => { const y = m[(+r.m.slice(0, 4) - 1) + r.m.slice(4)], p = r.m === last.slice(0, 7) ? W.daily.filter((x) => x.d.startsWith(r.m)) : null, g = (k) => p.reduce((a, x) => a + (x[k] || 0), 0); return { k: r.m, s: r.s, tx: r.tx, cv: r.s ? r.tx / r.s : null, rev: r.rev, dr: p?.length ? pct(g('rev'), g('rev_ly')) : y ? pct(r.rev, y.rev) : null }; }); })(), [{ k: 'k', l: 'Month', f: (r) => new Date(r.k + '-15').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) }, N('s', 'Visits', nS), N('tx', 'Orders', n0), C('cv', 'Conversion'), N('rev', 'Sales', eurS), D('dr', 'Change')], 'months'] }[tab];
  T.set(V[0], { cols: V[1], sort: tab === 'mo' ? 'k' : 'rev', dir: -1, o: { key: null, many: V[2], one: V[2].replace(/ies$/, 'y').replace(/s$/, ''), text: (r) => r.k, tools: [choice('Break down by', [['ch', 'Channels'], ['br', 'Brands'], ['crm', 'CRM links'], ['dev', 'Devices'], ['city', 'Cities'], ['mo', 'Months']], tab, (v) => { WE.tab = v; table(); })] } });
}
/* live figures through the viewer's Supermetrics connector */
function smRows(payload) {
  const p = payload && (payload.data || payload), d = p && (p.data !== undefined ? p.data : p);
  if (Array.isArray(d)) { const [hd, ...rs] = d; return rs.map((r) => Object.fromEntries(hd.map((k, i) => [k, r[i]]))); }
  if (typeof d !== 'string') return null;
  const lines = d.split('\n'), m = lines[0].match(/\{(.+)\}:/); if (!m) return null;
  const hd = m[1].split(','), split = (s) => { const o = []; let cur = '', q = false; for (const ch of s) { if (ch === '"') q = !q; else if (ch === ',' && !q) { o.push(cur); cur = ''; } else cur += ch; } o.push(cur); return o; };
  return lines.slice(1).filter((l) => l.trim()).map((l) => Object.fromEntries(split(l.trim()).map((v, i) => [hd[i], v])));
}
async function smQuery(fields, start, end) {
  const srv = await WE.mcp.server(SM);
  let r = await srv.data_query({ ds_id: 'GAWA', ds_accounts: WE.W.property, fields, date_range_type: 'custom', start_date: start, end_date: end, settings: { ROUND_METRICS_TO: 0 }, compress: true, max_rows: 1000 });
  for (let n = 0; n < 8; n++) { const st = r && (r.data || r).status; if (st === 'completed' || !(r.data || r).schedule_id) break; r = await srv.get_async_query_results({ schedule_id: (r.data || r).schedule_id, compress: true }); }
  const rows = smRows(r); if (!rows) throw new Error('unexpected reply'); return rows;
}
async function refresh(b, st) {
  b.disabled = true; st.textContent = 'Reading Google Analytics…';
  try {
    const end = addD(today(), -1), start = WE.W.window.ty[0], f = 'date,sessions,addToCarts,transactions,purchaseRevenue', fc = CHGRP + ',sessions,addToCarts,checkouts,transactions,purchaseRevenue', x = (v) => v == null || v === '' || v === 'null' ? 0 : +v;
    const ty = await smQuery(f, start, end), ly = await smQuery(f, addD(start, -364), addD(end, -364)), cty = await smQuery(fc, start, end), cly = await smQuery(fc, addD(start, -364), addD(end, -364));
    const L = Object.fromEntries(ly.map((r) => [r.date, r])), CL = Object.fromEntries(cly.map((r) => [String(r[CHGRP]).trim(), r]));
    WE.W = { ...WE.W, as_of: end, daily: ty.map((r) => { const l = L[addD(r.date, -364)] || {}; return { d: r.date, s: x(r.sessions), s_ly: x(l.sessions), tx: x(r.transactions), tx_ly: x(l.transactions), rev: x(r.purchaseRevenue), rev_ly: x(l.purchaseRevenue) }; }).sort((a, b) => a.d < b.d ? -1 : 1),
      channels: cty.map((r) => { const k = String(r[CHGRP]).trim(), l = CL[k]; return { ch: k, s: x(r.sessions), s_ly: l ? x(l.sessions) : null, tx: x(r.transactions), tx_ly: l ? x(l.transactions) : null, rev: x(r.purchaseRevenue), rev_ly: l ? x(l.purchaseRevenue) : null }; }).filter((c) => c.s > 100) };
    draw(`Read just now, to ${fdate(end)}. Brands, CRM links, devices and cities are of ${fdate(WE.W.window.ty[1] || WE.W.daily[0].d)}.`);
  } catch (e) { st.textContent = e && (e.code === 'server_not_connected' || e.code === 'not_granted') ? 'Supermetrics is not connected for you here. Showing the saved data.' : `Google Analytics could not be read just now (${(e && (e.code || e.message)) || 'error'}). Showing the saved data.`; b.disabled = false; }
}
