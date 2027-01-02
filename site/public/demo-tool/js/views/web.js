/* Website: Google Analytics 4 against last year. */
import { h, chg, n0, nS, eur, eurS, pct, pctS, share, fdate, fdateY, wday, brandName, nf, ASK } from '../core.js';
import { columns } from '../charts.js';
import { web } from '../data.js';
import { page, grid, small, choice } from '../ui.js';
import { TABS } from './crm.js';

const WE = { tab: 'ch' };
const cv = (tx, s) => s ? (tx / s * 100).toFixed(2) + '%' : '—';
let P, T;
export async function init() {
  P = page('marketing-web', 'Marketing', TABS); WE.W = await web(); if (!WE.W) { P.set({ say: 'No website data loaded yet.' }); return; }
  T = grid(P.table, { title: 'Breakdown', key: 'k', search: 'Search', file: () => `website_${WE.tab}.csv` });
  draw();
}
function draw(state) {
  const W = WE.W, d = W.daily, S = (k) => d.reduce((a, r) => a + (r[k] || 0), 0), t = { s: S('s'), tx: S('tx'), rev: S('rev') }, l = { s: S('s_ly'), tx: S('tx_ly'), rev: S('rev_ly') }, last = d.at(-1).d;
  const dS = pct(t.s, l.s), dC = pct(t.tx / t.s, l.tx / l.s), dA = pct(t.rev / t.tx, l.rev / l.tx), lead = [[dS, dS < 0 ? 'fewer visits' : 'more visits'], [dC, dC < 0 ? 'weaker conversion' : 'better conversion'], [dA, dA < 0 ? 'a smaller basket' : 'a bigger basket']].sort((a, b) => Math.abs(b[0]) - Math.abs(a[0]))[0][1];
  const ch = W.channels.filter((c) => c.rev_ly != null).sort((a, b) => (a.rev - a.rev_ly) - (b.rev - b.rev_ly)), B = W.brands.filter((r) => r.v >= 20000), k = (r) => r.v ? r.rev / r.v * 1000 : 0, med = B.map(k).sort((a, b) => a - b)[B.length >> 1], look = [...B].sort((a, b) => b.v * Math.max(0, med - k(b)) - a.v * Math.max(0, med - k(a)))[0];
  const st = h('span', { class: 'muted', role: 'status' }, state || `Data to ${fdateY(W.as_of)}.`);
  P.set({
    period: `${fdate(d[0].d)} – ${fdateY(last)}`, tools: [st], ask: 'What moved online sales this season? Split traffic, conversion and basket by channel and brand against last year, and give me three things to fix.',
    say: `Online sales are ${pctS(pct(t.rev, l.rev))} on last year, mostly because of ${lead}.`,
    kpis: [['Online sales', eurS(t.rev), [chg(pct(t.rev, l.rev)), ' vs ', eurS(l.rev)]], ['Visits', nS(t.s), [chg(dS), ' vs ', nS(l.s)]], ['Conversion', cv(t.tx, t.s), 'last year ' + cv(l.tx, l.s)], ['Average order', '€' + (t.rev / t.tx).toFixed(0), [chg(dA), ' vs €' + (l.rev / l.tx).toFixed(0)]]],
    chart: { title: 'Online sales by day', key: [['k-ty', 'This year'], ['k-ly', 'Same weekday last year']], draw: (x) => columns(x, d.map((r) => ({ x: fdate(r.d), v: r.rev, ref: r.rev_ly, tip: `${wday(r.d)} ${fdate(r.d)}: ${eur(r.rev)} · ${nf.format(r.tx)} orders · ${nS(r.s)} visits${r.rev_ly ? ` · last year ${eur(r.rev_ly)} (${pctS(pct(r.rev, r.rev_ly))})` : ''}` })), { label: 'Daily online sales against the same weekday last year' }) },
    todo: { rows: [{ t: `Win back ${ch[0].ch} traffic`, s: `The biggest loss of all channels: visits ${pctS(pct(ch[0].s, ch[0].s_ly))}.`, v: eurS(ch[0].rev - ch[0].rev_ly), ask: `Online sales from ${ch[0].ch} fell against last year. Find out why: landing pages, devices, brands, dates.`, go: `${ASK} why` }, look && { t: `${brandName(look.b)} is looked at, not bought`, s: `${nS(look.v)} product views, €${k(look).toFixed(0)} of sales per 1,000 against €${med.toFixed(0)} for most brands. Check price and stock online.` }].filter(Boolean) },
    how: [['Source', 'Google Analytics 4. An order goes to the last click before it.'], ['Last year', 'Same weekdays of 2025. Channels use your own grouping.'], ['Against the tills', 'Google Analytics sees about two thirds of e-shop sales.'], ['Product views', 'Pages of products seen, not added to the basket.']],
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
