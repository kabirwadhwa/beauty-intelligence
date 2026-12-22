/* Website: GA4 snapshot, with a live refresh through the viewer's Supermetrics connector. */
import { $, h, td, kpi, chg, nf, n0, nS, eur, eurS, pct, pctS, fdate, wday, addD, today, brandName, segmented } from '../core.js';
import { columns } from '../charts.js';
import { web } from '../data.js';

const SM = 'Supermetrics Marketing Analytics', CHGRP = 'c_sessioncustomchannelgroup_7817555240';
const WE = { bs: 'v' };
const cvr = (tx, s) => s ? (tx / s * 100).toFixed(2) + '%' : '—';
export async function init() {
  const W = await web();
  if (!W) { $('#we-title').textContent = 'No website data yet'; $('#we-lede').textContent = 'Run `bi ga4-snapshot`, or connect Supermetrics and refresh.'; return; }
  WE.W = W; drawWeb();
  segmented($('#we-bs'), WE.bs, (v) => { WE.bs = v; drawBrands(); });
  $('#we-fresh').textContent = `Snapshot pulled from GA4 through Supermetrics, data to ${fdate(W.as_of)} ${W.as_of.slice(0, 4)}.`;
  try { WE.mcp = await window.claude.use('mcp'); } catch { WE.mcp = null; }
  if (WE.mcp) { const b = $('#we-refresh'); b.hidden = false; b.addEventListener('click', refreshWeb); }
}
function drawWeb() {
  const W = WE.W, d = W.daily, S = (k) => d.reduce((a, r) => a + (r[k] || 0), 0);
  const T = { s: S('s'), tx: S('tx'), rev: S('rev'), atc: S('atc') }, L = { s: S('s_ly'), tx: S('tx_ly'), rev: S('rev_ly'), atc: S('atc_ly') };
  const dr = pct(T.rev, L.rev), last = d[d.length - 1].d;
  $('#we-kick').textContent = `Website · Google Analytics 4 · ${fdate(d[0].d)} – ${fdate(last)} ${last.slice(0, 4)}`;
  const dS = pct(T.s, L.s), dC = pct(T.tx / T.s, L.tx / L.s), dA = pct(T.rev / T.tx, L.rev / L.tx), lead = [['traffic', dS], ['conversion', dC], ['basket', dA]].sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0][0];
  $('#we-title').textContent = `Online sales are ${dr < 0 ? 'down' : 'up'} ${Math.abs(dr).toFixed(0)}% this season, ` + (lead === 'traffic' ? `driven by ${dS < 0 ? 'fewer' : 'more'} visits, not conversion` : lead === 'conversion' ? `driven by ${dC < 0 ? 'weaker' : 'stronger'} conversion` : `driven by a ${dA < 0 ? 'smaller' : 'bigger'} basket`);
  const ch = [...W.channels].filter((c) => c.rev_ly != null).sort((a, b) => (a.rev - a.rev_ly) - (b.rev - b.rev_ly));
  const worst = ch.slice(0, 3).map((c) => `${c.ch} ${eurS(c.rev - c.rev_ly)}`).join(', ');
  $('#we-lede').textContent = `${eurS(T.rev)} of e-shop revenue from ${nS(T.s)} sessions, against ${eurS(L.rev)} on the same weekdays of 2025. Conversion was ${cvr(T.tx, T.s)} (${cvr(L.tx, L.s)} last year) and the average order €${(T.rev / T.tx).toFixed(0)} (€${(L.rev / L.tx).toFixed(0)}). Biggest gaps: ${worst}.`;
  $('#we-kpis').replaceChildren(
    kpi('Online revenue', eurS(T.rev), [chg(dr), ' vs ', eurS(L.rev)], 'act'), kpi('Sessions', nS(T.s), [chg(pct(T.s, L.s)), ' vs ', nS(L.s)]),
    kpi('Orders', nS(T.tx), [chg(pct(T.tx, L.tx)), ' vs ', nS(L.tx)]), kpi('Conversion', cvr(T.tx, T.s), 'last year ' + cvr(L.tx, L.s)),
    kpi('Average order', '€' + (T.rev / T.tx).toFixed(0), [chg(pct(T.rev / T.tx, L.rev / L.tx)), ' vs €' + (L.rev / L.tx).toFixed(0)]));
  const ph = (a, b) => { const r = d.filter((x) => x.d >= a && x.d <= b); if (!r.length) return null; const t = r.reduce((o, x) => o + x.rev, 0), l = r.reduce((o, x) => o + (x.rev_ly || 0), 0); return pct(t, l); };
  const last6 = d.slice(-6), l6 = ph(last6[0].d, last);
  $('#we-phase').textContent = `The last six days ran at ${pctS(l6)} on last year (${fdate(last6[0].d)} to ${fdate(last)}), after ${pctS(ph(d[0].d, addD(last6[0].d, -1)))} over the season before it.`;
  $('#we-ch tbody').replaceChildren(...[...W.channels].sort((a, b) => b.rev - a.rev).map((c) => h('tr', {}, td(c.ch), td(nS(c.s), 'n'), h('td', { class: 'n' }, chg(pct(c.s, c.s_ly))), td(cvr(c.tx, c.s), 'n'), td(c.s_ly ? cvr(c.tx_ly, c.s_ly) : '—', 'n'), td(eurS(c.rev), 'n'), h('td', { class: 'n' }, chg(pct(c.rev, c.rev_ly))), h('td', { class: 'n' }, h('span', { class: c.rev_ly == null ? '' : c.rev >= c.rev_ly ? 'up' : 'down' }, c.rev_ly == null ? '—' : (c.rev >= c.rev_ly ? '+' : '') + eurS(c.rev - c.rev_ly))))));
  drawBrands(); drawWebCRM(); drawWebChart();
  $('#we-dev tbody').replaceChildren(...W.devices.map((r) => h('tr', {}, td(`${r.dev[0].toUpperCase() + r.dev.slice(1)}, ${r.vis}`), td(nS(r.s), 'n'), td(r.s ? (r.atc / r.s * 100).toFixed(1) + '%' : '—', 'n'), td(cvr(r.tx, r.s), 'n'), td(eurS(r.rev), 'n'))));
  $('#we-city tbody').replaceChildren(...W.cities.slice(0, 15).map((r) => h('tr', {}, td(r.city), td(nS(r.s), 'n'), td(cvr(r.tx, r.s), 'n'), td(eurS(r.rev), 'n'))));
  const mo = Object.fromEntries(W.monthly.map((r) => [r.m, r])), MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  $('#we-mo tbody').replaceChildren(...[...W.monthly].reverse().map((r) => { const ly = mo[(+r.m.slice(0, 4) - 1) + r.m.slice(4)], dm = r.m === last.slice(0, 7) ? d.filter((x) => x.d.startsWith(r.m)) : null, part = dm && dm.length ? { t: dm.reduce((a, x) => a + x.rev, 0), l: dm.reduce((a, x) => a + (x.rev_ly || 0), 0) } : null; return h('tr', {}, td(MN[+r.m.slice(5) - 1] + ' ' + r.m.slice(0, 4) + (r.m === last.slice(0, 7) ? ' (to ' + +last.slice(8) + ')' : '')), td(nS(r.s), 'n'), td(nS(r.u), 'n'), td(nS(r.tx), 'n'), td(cvr(r.tx, r.s), 'n'), td(eurS(r.rev), 'n'), h('td', { class: 'n' }, part ? chg(pct(part.t, part.l)) : ly ? chg(pct(r.rev, ly.rev)) : '—')); }));
  const co = W.channels.reduce((a, c) => ({ t: a.t + (c.co || 0), l: a.l + (c.co_ly || 0) }), { t: 0, l: 0 });
  $('#we-track').textContent = `Tracking check: GA4 counts ${pctS(pct(co.t, co.l))} checkouts on last year while orders moved only ${pctS(pct(T.tx, L.tx))}. The begin_checkout event changed during 2026, so checkout-based funnels are not comparable year on year; use add-to-cart and orders. Some brands are also logged under two spellings (for example "YVES SAINT LAURENT" and "Yves Saint Laurent"); the app merges them.`;
}
function drawWebChart() {
  columns($('#we-chart'), WE.W.daily.map((r) => ({ x: fdate(r.d), v: r.rev, ref: r.rev_ly, tip: `${wday(r.d)} ${fdate(r.d)}: ${eur(r.rev)} · ${nf.format(r.tx)} orders · ${nS(r.s)} sessions${r.rev_ly ? ` · last year ${eur(r.rev_ly)} (${pctS(pct(r.rev, r.rev_ly))})` : ''}` })), { label: 'Daily online revenue against the same weekday last year' });
}
function drawBrands() {
  const B = WE.W.brands.filter((r) => r.v >= 20000), k = WE.bs;
  const rpk = (r) => r.v ? r.rev / r.v * 1000 : 0, med = [...B].map(rpk).sort((a, b) => a - b)[B.length >> 1];
  const key = { v: (r) => r.v, gap: (r) => r.v * Math.max(0, med - rpk(r)), drop: (r) => r.v_ly ? r.v_ly - r.v : -1e12 }[k];
  const rows = [...B].sort((a, b) => key(b) - key(a)).slice(0, 40);
  $('#we-bnote').textContent = k === 'gap' ? `Brands with many product views but online revenue per 1,000 views below the median (€${med.toFixed(0)}). People research these online; push them in store and in CRM with the product they looked at.` : k === 'drop' ? 'Brands that lost the most product views on last year. Fewer views usually means less traffic sent to them, not weaker interest in store.' : `${WE.W.window.ty.map(fdate).join(' – ')}, against the same weekdays of 2025. Brands below 20,000 views are left out. Product views fell more than sessions, so part of the drop may be tracking of view_item, not interest.`;
  $('#we-br tbody').replaceChildren(...rows.map((r) => h('tr', {}, td(brandName(r.b)), td(nS(r.v), 'n'), h('td', { class: 'n' }, r.v_ly ? chg(pct(r.v, r.v_ly)) : '—'), td(n0(r.u), 'n'), td(eurS(r.rev), 'n'), h('td', { class: 'n' }, r.rev_ly ? chg(pct(r.rev, r.rev_ly)) : '—'), td('€' + rpk(r).toFixed(0), 'n'))));
}
function drawWebCRM() {
  const C = WE.W.campaigns, j = C.filter((c) => c.ins_rev != null && c.ins_rev > 0), g = j.reduce((a, c) => a + c.rev, 0), i = j.reduce((a, c) => a + c.ins_rev, 0);
  const crm = WE.W.channels.find((c) => c.ch === 'CRM') || WE.crm0; WE.crm0 = crm; const stale = C.filter((c) => c.stale).sort((a, b) => b.s - a.s);
  $('#we-crmnote').textContent = `GA4 gives an order to the last click before it, online only. Insider counts orders after any click within its window, and includes store purchases where the card is known. The two will never match, but the ratio tells you which campaigns live on store sales and which only on the e-shop. ${j.length} of the top ${C.length} Insider campaigns in GA4 could be matched by name.`;
  $('#we-crmkpis').replaceChildren(!crm ? null : kpi('CRM channel in GA4', eurS(crm.rev), [chg(pct(crm.rev, crm.rev_ly)), ' vs ', eurS(crm.rev_ly)]), !crm ? null : kpi('CRM conversion', cvr(crm.tx, crm.s), 'last year ' + cvr(crm.tx_ly, crm.s_ly)),
    kpi('Matched campaigns, GA4', eurS(g), j.length + ' campaigns'), kpi('Same campaigns, Insider', eurS(i), (i / g).toFixed(1) + '× what GA4 sees', 'act'),
    stale.length ? kpi('Old links still bringing traffic', nS(stale.reduce((a, c) => a + c.s, 0)), stale[0].name.slice(0, 22) + '…') : null);
  const rows = [...C].sort((a, b) => b.rev - a.rev).slice(0, 60);
  $('#we-crm tbody').replaceChildren(...rows.map((c) => h('tr', {}, h('td', { class: 'cn' }, c.name, c.stale ? h('span', { class: 'flag' }, 'old link') : null, h('small', {}, [{ email: 'Email', sms: 'SMS', push: 'Push', trigger: 'Automation' }[c.ch], c.ins_d ? 'sent ' + fdate(c.ins_d) : null].filter(Boolean).join(' · '))),
    td(nS(c.s), 'n'), td(n0(c.tx), 'n'), td(eurS(c.rev), 'n'), td(c.ins_rev != null ? eurS(c.ins_rev) : '—', 'n'), td(c.ins_rev && c.rev ? (c.ins_rev / c.rev).toFixed(1) + '×' : '—', 'n'))));
}
/* live refresh through the viewer's Supermetrics connector */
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
async function refreshWeb() {
  const b = $('#we-refresh'), st = $('#we-state'); b.disabled = true; st.className = 'pill part'; st.textContent = 'Refreshing…';
  try {
    const end = addD(today(), -1), start = WE.W.window.ty[0], lys = addD(start, -364), lye = addD(end, -364);
    const f = 'date,sessions,addToCarts,transactions,purchaseRevenue', fc = CHGRP + ',sessions,addToCarts,checkouts,transactions,purchaseRevenue';
    const [ty, ly, cty, cly] = await Promise.all([smQuery(f, start, end), smQuery(f, lys, lye), smQuery(fc, start, end), smQuery(fc, lys, lye)]);
    const L = Object.fromEntries(ly.map((r) => [r.date, r])), x = (v) => v == null || v === '' || v === 'null' ? 0 : +v;
    WE.W.daily = ty.map((r) => { const l = L[addD(r.date, -364)] || {}; return { d: r.date, s: x(r.sessions), s_ly: x(l.sessions), atc: x(r.addToCarts), atc_ly: x(l.addToCarts), tx: x(r.transactions), tx_ly: x(l.transactions), rev: x(r.purchaseRevenue), rev_ly: x(l.purchaseRevenue) }; }).sort((a, b) => a.d < b.d ? -1 : 1);
    const CL = Object.fromEntries(cly.map((r) => [String(r[CHGRP]).trim(), r]));
    WE.W.channels = cty.map((r) => { const k = String(r[CHGRP]).trim(), l = CL[k]; return { ch: k, s: x(r.sessions), s_ly: l ? x(l.sessions) : null, atc: x(r.addToCarts), atc_ly: l ? x(l.addToCarts) : null, co: x(r.checkouts), co_ly: l ? x(l.checkouts) : null, tx: x(r.transactions), tx_ly: l ? x(l.transactions) : null, rev: x(r.purchaseRevenue), rev_ly: l ? x(l.purchaseRevenue) : null }; }).filter((c) => c.s > 100);
    WE.W.as_of = end; drawWeb();
    st.className = 'pill live'; st.textContent = 'Live'; $('#we-fresh').textContent = `Daily figures and channels refreshed from GA4 just now, to ${fdate(end)}. Brands, CRM, devices and cities are from the snapshot.`;
  } catch (e) {
    st.className = 'pill off'; st.textContent = 'Snapshot';
    $('#we-fresh').textContent = e && (e.code === 'server_not_connected' || e.code === 'not_granted') ? 'Supermetrics is not connected for you here, so this stays on the snapshot.' : 'Could not refresh from GA4 just now (' + ((e && (e.code || e.message)) || 'error') + '). Showing the snapshot.';
  } finally { b.disabled = false; }
}