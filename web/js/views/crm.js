/* CRM campaigns: what Insider reports, by month, channel and campaign. */
import { h, chg, n0, nS, eur, eurS, pct, pctS, share, nf, addD, fdate, fdateY } from '../core.js';
import { stacked } from '../charts.js';
import { media, web } from '../data.js';
import { page, grid, small } from '../ui.js';

export const TABS = [['marketing', 'CRM'], ['marketing-ads', 'Meta Ads'], ['marketing-web', 'Website']];
const CH = { email: 'Email', sms: 'SMS', whatsapp: 'WhatsApp' }, MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export async function init() {
  const [M, W] = await Promise.all([media(), web()]), P = page('marketing', 'Marketing', TABS), rows = M.crm; if (!rows.length) { P.set({ say: 'No campaign export loaded yet. Drop the Insider analytics export in Ask KOR.' }); return; }
  const last = rows.reduce((a, r) => r.d > a ? r.d : a, ''), cut = '2025' + last.slice(4), sum = (f) => rows.filter(f).reduce((a, r) => ({ rev: a.rev + (r.rev || 0), sent: a.sent + (r.sent || 0), n: a.n + 1 }), { rev: 0, sent: 0, n: 0 });
  const ty = (ch) => sum((r) => r.d >= '2026' && (!ch || r.ch === ch)), ly = (ch) => sum((r) => r.d < '2026' && r.d <= cut && (!ch || r.ch === ch)), T = ty(), L = ly(), k = (r) => r.sent ? r.rev / r.sent * 1000 : 0;
  const by = {}; for (const r of M.crm_monthly) { const o = by[r.m.slice(5)] ||= { ref: 0 }; if (r.m >= '2026') o[r.ch] = (o[r.ch] || 0) + (r.rev || 0); else o.ref += r.rev || 0; }
  const months = Object.keys(by).sort().map((m) => { const o = by[m], t = (o.email || 0) + (o.sms || 0) + (o.whatsapp || 0); return { ...o, x: MN[+m - 1], tip: `${MN[+m - 1]}: ${eurS(t)} (email ${eurS(o.email || 0)}, SMS ${eurS(o.sms || 0)}, WhatsApp ${eurS(o.whatsapp || 0)}) · 2025 ${eurS(o.ref)}` }; });
  const j = W ? W.campaigns.filter((c) => c.ins_rev > 0) : [], ins = j.reduce((a, c) => a + c.ins_rev, 0), ga = j.reduce((a, c) => a + c.rev, 0), big = rows.filter((r) => r.d >= '2026' && r.d < addD(last, -3) && r.sent >= 5000), avg = k(T), weak = big.filter((r) => k(r) < avg / 4 && r.ch === 'email'), S = ty('sms'), E = ty('email');
  P.set({
    period: `1 Jan – ${fdateY(last)}`, ask: 'Which CRM campaigns earned the most per 1,000 messages this year and which should we stop? Compare email, SMS and WhatsApp, and check against the tills where you can.',
    say: `Insider credits ${eurS(T.rev)} to CRM this year, ${pctS(pct(T.rev, L.rev))} on 2025. Google Analytics sees ${ins ? `one euro in ${(ins / ga).toFixed(0)}` : 'less'} of it.`,
    kpis: [['CRM sales, Insider', eurS(T.rev), [chg(pct(T.rev, L.rev)), ' vs ', eurS(L.rev)]], ['Email', eurS(E.rev), `€${k(E).toFixed(0)} per 1,000 sent`], ['SMS', eurS(S.rev), `€${k(S).toFixed(0)} per 1,000 sent`], ['Messages sent', nS(T.sent), [chg(pct(T.sent, L.sent)), ' on 2025']]],
    chart: { title: 'CRM sales by month, Insider', key: [['k-email', 'Email'], ['k-sms', 'SMS'], ['k-whatsapp', 'WhatsApp'], ['k-ly', '2025 total']], draw: (b) => stacked(b, months, [['email', 'm-email'], ['sms', 'm-sms'], ['whatsapp', 'm-whatsapp']], { label: 'CRM sales by month and channel, 2026 against 2025' }) },
    todo: { rows: [{ t: `Stop or retarget ${n0(weak.length)} weak emails`, s: `They earned less than a quarter of the average per 1,000 sent.`, v: nS(weak.reduce((a, r) => a + r.sent, 0)) + ' sent', ask: 'List the emails of 2026 that earned the least per 1,000 delivered, with date, subject, segment and what to change. Excel.', go: 'Ask KOR for the list' }, { t: 'Move the best offers to SMS', s: `€${k(S).toFixed(0)} per 1,000 against €${k(E).toFixed(0)} by email. Check it against the cost of sending.` }, { t: 'Keep one customer in ten out', s: 'Only the difference with them shows what CRM adds.', href: '#customers-lists', go: 'Open the lists' }] },
    how: [['Sales', 'Insider’s own count: an order is credited to a channel when the customer clicked its message first, in store too when the card is known. Channels can overlap and do not add up to till sales.'], ['Last year', 'Same dates in 2025. It was Insider’s first year, so part of the growth is more sending.'], ['Left out', `${nf.format(M.crm_tests || 0)} tests and sends under 100 people.`]],
  });
  const rate = (a, b) => a != null && b ? a / b : null;
  grid(P.table, { title: 'Campaigns', key: 'id', sort: 'd', search: 'Search a campaign or subject line', one: 'campaign', many: 'campaigns', note: 'Sales of the last few days before the export are not complete.', file: 'crm_campaigns.csv', text: (r) => `${r.name} ${r.subject || ''}`,
    filters: [{ label: 'All channels', options: Object.entries(CH), test: (r, v) => r.ch === v }, { label: 'Both years', options: [['2026', '2026'], ['2025', '2025']], test: (r, v) => r.d.startsWith(v) }],
    cols: [{ k: 'name', l: 'Campaign', f: (r) => small(r.name || r.id, [CH[r.ch] || r.ch, r.subject].filter(Boolean).join(' · ')) }, { k: 'd', l: 'Sent on', n: 1, f: (r) => fdateY(r.d) }, { k: 'sent', l: 'Sent', n: 1, f: (r) => n0(r.sent) }, { k: 'open', l: 'Opened', n: 1, f: (r) => share(r.open, 1) }, { k: 'click', l: 'Clicked', n: 1, f: (r) => share(r.click, 1) }, { k: 'rev', l: 'Sales', n: 1, f: (r) => eur(r.rev) }, { k: 'per', l: '€ per 1,000', n: 1, f: (r) => r.per == null ? '—' : '€' + r.per.toFixed(1) }] })
    .set(rows.map((r, i) => ({ ...r, id: r.id || i, open: r.ch === 'sms' ? null : rate(r.opens, r.dlv || r.sent), click: rate(r.clk, r.dlv || r.sent), per: r.sent >= 1000 ? k(r) : null })));
}
