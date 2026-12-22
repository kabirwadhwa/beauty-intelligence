/* Campaigns and media: Insider results and paid media exports. */
import { $, h, td, kpi, chg, nf, n0, nS, eur, eurS, pct, fdate, fdateY } from '../core.js';
import { columns, stacked } from '../charts.js';
import { media } from '../data.js';

const PLAT = { meta: 'Meta Ads', google_ads: 'Google Ads', ga4: 'GA4' };
const CHN = { email: 'Email', sms: 'SMS', whatsapp: 'WhatsApp' };
const CONN = [
  ['Insider email, SMS, WhatsApp', 'Analytics exports from the Insider panel', 'crm', 'Insider Analytics keys (connector built)'],
  ['Insider audiences', 'Segment CSV upload, holdout left out', 'out', 'Insider UCD key (connector built)'],
  ['Meta Ads', 'Ads Manager export, daily by campaign', 'meta', 'Meta Marketing API, system user token'],
  ['Google Ads', 'Campaign report, segmented by day', 'google_ads', 'Google Ads API, developer token'],
  ['Google Analytics 4', 'Supermetrics connector (live), see Website page', 'ga4c', 'GA4 Data API or free BigQuery export']];
const STEPS = [
  ['Meta Ads', 'Ads Manager, Campaigns tab, Breakdown by time: Day, then Export table data.', 'Campaign name, Amount spent, Impressions, Link clicks, Purchases, Purchases conversion value'],
  ['Google Ads', 'Campaigns, Segment by time: Day, then Download.', 'Campaign, Cost, Impr., Clicks, Conversions, Conv. value, Currency code'],
  ['GA4', 'Reports, Acquisition, Traffic acquisition, add Date as a secondary dimension, then Download CSV.', 'Session source / medium, Sessions, Key events, Total revenue']];
const ME = { page: 0, per: 25 };
export async function init() {
  const M = await media();
  const has = { meta: 0, google_ads: 0, ga4: 0 }; for (const r of M.daily) has[r.p] = 1;
  $('#me-conn tbody').replaceChildren(...CONN.map(([s, r, k, api]) => { const on = k === 'out' || k === 'ga4c' || (k === 'crm' ? M.crm.length : has[k]); return h('tr', {}, td(s), td(r), h('td', {}, h('span', { class: 'pill ' + (on ? 'live' : 'off') }, k === 'out' ? 'Files ready' : k === 'ga4c' ? 'Connected' : on ? 'Loaded' : 'No file yet')), td(api)); }));
  if (M.crm && M.crm.length) initCRM(M);
  const ads = M.daily.filter((r) => r.p !== 'ga4'), T = ads.reduce((a, r) => ({ s: a.s + (r.spend || 0), c: a.c + (r.clk || 0), v: a.v + (r.rev || 0), n: a.n + (r.conv || 0) }), { s: 0, c: 0, v: 0, n: 0 });
  const ses = M.daily.filter((r) => r.p === 'ga4').reduce((a, r) => a + (r.ses || 0), 0);
  if (!M.daily.length) {
    if (!M.crm.length) $('#me-title').textContent = 'No media files yet';
    $('#me-kpis').hidden = true; $('#me-empty').hidden = false;
    $('#me-steps').replaceChildren(...STEPS.map(([t, w, c]) => h('li', {}, h('b', {}, t), h('p', {}, w), h('small', {}, 'Columns: ' + c))));
    return;
  }
  $('#me-kpis').replaceChildren(kpi('Ad spend', eurS(T.s), T.c ? 'CPC €' + (T.s / T.c).toFixed(2) : null), kpi('Ad revenue', eurS(T.v), T.s ? 'ROAS ' + (T.v / T.s).toFixed(2) : null, 'act'),
    kpi('Conversions', nS(T.n)), kpi('Web sessions', ses ? nS(ses) : '—', 'GA4'));
  if (ads.length) {
    $('#me-chartbox').hidden = false; const by = {}; for (const r of ads) by[r.d] = (by[r.d] || 0) + (r.spend || 0);
    $('#me-key').textContent = [...new Set(ads.map((r) => PLAT[r.p] || r.p))].join(' + ');
    columns($('#me-fig'), Object.entries(by).sort().map(([d, v]) => ({ x: fdate(d), v, tip: `${fdate(d)}: ${eur(v)}` })), { label: 'Daily ad spend' });
  }
  if (M.campaigns.length) {
    $('#me-tables').hidden = false;
    const ps = [...new Set(M.campaigns.map((r) => r.p))]; $('#me-p').append(...ps.map((p) => new Option(PLAT[p] || p, p)));
    const draw = () => { const p = $('#me-p').value; $('#me-tbl tbody').replaceChildren(...M.campaigns.filter((r) => !p || r.p === p).map((r) => h('tr', {}, td(r.campaign), td(PLAT[r.p] || r.p), td(r.p === 'ga4' ? '—' : eur(r.spend), 'n'), td(n0(r.clk), 'n'), td(r.spend && r.clk ? '€' + (r.spend / r.clk).toFixed(2) : '—', 'n'), td(n0(r.conv), 'n'), td(eur(r.rev), 'n'), td(r.spend && r.rev ? (r.rev / r.spend).toFixed(1) : r.ses ? nS(r.ses) + ' sessions' : '—', 'n')))); };
    $('#me-p').addEventListener('change', draw); draw();
  }
}
function initCRM(M) {
  $('#me-crmbox').hidden = false;
  const rows = M.crm, last = rows.reduce((a, r) => r.d > a ? r.d : a, ''), cut = '2025' + last.slice(4);
  const sum = (f) => rows.filter(f).reduce((a, r) => ({ rev: a.rev + (r.rev || 0), sent: a.sent + (r.sent || 0), conv: a.conv + (r.conv || 0), n: a.n + 1 }), { rev: 0, sent: 0, conv: 0, n: 0 });
  const ty = (ch) => sum((r) => r.d >= '2026' && (!ch || r.ch === ch)), ly = (ch) => sum((r) => r.d < '2026' && r.d <= cut && (!ch || r.ch === ch));
  const T = ty(), L = ly(), dd = pct(T.rev, L.rev);
  const dl = fdate(last);
  $('#me-title').textContent = `Insider CRM drove ${eurS(T.rev)} this year, ${dd >= 0 ? 'up' : 'down'} ${Math.abs(dd).toFixed(0)}% on 2025`;
  $('#me-lede').textContent = `Email, SMS and WhatsApp campaigns from 1 January to ${dl} 2026, against the same dates in 2025. Revenue and orders are Insider's own attribution. 2025 was Insider's ramp-up year, so part of the growth is more sending.`;
  const ch = (k) => { const a = ty(k), b = ly(k); return kpi(CHN[k], eurS(a.rev), b.rev ? [chg(pct(a.rev, b.rev)), ` · ${nf.format(a.n)} sends`] : `${nf.format(a.n)} sends, new this year`); };
  $('#me-crmkpis').replaceChildren(kpi('CRM revenue 2026', eurS(T.rev), [chg(dd), ' vs ', eurS(L.rev)], 'act'), ch('email'), ch('sms'), ch('whatsapp'),
    kpi('Revenue per 1,000 sent', '€' + (T.rev / T.sent * 1000).toFixed(0), [chg(pct(T.rev / T.sent, L.rev / L.sent)), ' vs €' + (L.rev / L.sent * 1000).toFixed(0)]));
  $('#me-crmkey').replaceChildren(...Object.keys(CHN).map((k) => h('span', {}, h('i', { class: 'k-' + k }), CHN[k])), h('span', {}, h('i', { class: 'k-ly' }), '2025 total'));
  drawCRM(M.crm_monthly);
  $('#me-crmnote').textContent = `Insider counts an order for a channel when the customer clicked that message first, so channels can overlap and the totals do not add up to till sales. ${nf.format(M.crm_tests || 0)} test sends and sends under 100 people are left out.`;
  ME.rows = rows;
  const run = () => { ME.page = 0; drawCampaigns(); };
  for (const id of ['#me-cq', '#me-cch', '#me-cy', '#me-cs']) $(id).addEventListener(id === '#me-cq' ? 'input' : 'change', run);
  $('#me-cprev').addEventListener('click', () => { if (ME.page > 0) { ME.page--; drawCampaigns(); } });
  $('#me-cnext').addEventListener('click', () => { if ((ME.page + 1) * ME.per < ME.list.length) { ME.page++; drawCampaigns(); } });
  drawCampaigns();
}
function drawCampaigns() {
  const q = $('#me-cq').value.trim().toLowerCase(), c = $('#me-cch').value, y = $('#me-cy').value, so = $('#me-cs').value;
  const rpk = (r) => r.sent ? (r.rev || 0) / r.sent * 1000 : 0, ctr = (r) => (r.dlv || r.sent) ? (r.clk || 0) / (r.dlv || r.sent) : 0;
  ME.list = ME.rows.filter((r) => (!c || r.ch === c) && (!y || r.d.startsWith(y)) && (!q || ((r.name || '') + ' ' + (r.subject || '')).toLowerCase().includes(q)));
  const key = { d: (r) => r.d, rev: (r) => r.rev || 0, rpk: (r) => r.sent >= 5000 ? rpk(r) : -1, ctr: (r) => r.sent >= 5000 ? ctr(r) : -1 }[so];
  ME.list.sort((a, b) => key(b) > key(a) ? 1 : key(b) < key(a) ? -1 : 0);
  const s = ME.page * ME.per, page = ME.list.slice(s, s + ME.per), rate = (a, b) => a != null && b ? (a / b * 100).toFixed(1) + '%' : '—';
  const tot = ME.list.reduce((a, r) => a + (r.rev || 0), 0);
  $('#me-ccount').textContent = `${nf.format(ME.list.length)} campaigns · ${eurS(tot)} revenue${so === 'rpk' || so === 'ctr' ? ' · ranked among sends of 5,000 or more' : ''}`;
  $('#me-cpage').textContent = ME.list.length ? `${s + 1}–${s + page.length}` : '';
  $('#me-crm tbody').replaceChildren(...page.map((r) => h('tr', {}, h('td', { class: 'cn' }, r.name || r.id, h('small', {}, [CHN[r.ch] || r.ch, fdateY(r.d), r.subject].filter(Boolean).join(' · '))),
    td(n0(r.sent), 'n'), td(r.ch === 'sms' ? '—' : rate(r.opens, r.dlv || r.sent), 'n'), td(rate(r.clk, r.dlv || r.sent), 'n'), td(n0(r.conv), 'n'), td(eur(r.rev), 'n'), td(r.sent ? '€' + rpk(r).toFixed(1) : '—', 'n'))));
}
function drawCRM(monthly) {
  const MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], by = {};
  for (const r of monthly) { const o = by[r.m.slice(5)] || (by[r.m.slice(5)] = { ref: 0 }); if (r.m.startsWith('2026')) o[r.ch] = (o[r.ch] || 0) + (r.rev || 0); else o.ref += r.rev || 0; }
  const rows = Object.keys(by).sort().map((m) => { const o = by[m], t = (o.email || 0) + (o.sms || 0) + (o.whatsapp || 0); return { ...o, x: MN[+m - 1], tip: `${MN[+m - 1]} 2026: ${eurS(t)} (email ${eurS(o.email || 0)}, SMS ${eurS(o.sms || 0)}, WhatsApp ${eurS(o.whatsapp || 0)}) · 2025 ${eurS(o.ref)}` }; });
  stacked($('#me-crmfig'), rows, [['email', 'm-email'], ['sms', 'm-sms'], ['whatsapp', 'm-whatsapp']], { label: 'CRM revenue by month and channel, 2026 against 2025' });
}
