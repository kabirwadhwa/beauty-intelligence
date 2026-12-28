/* Data: what the tool knows, how fresh it is, and what can be connected. */
import { h, n0, share, fdateY, cap, whenReady } from '../core.js';
import { sales, overview, media, web, ads, products } from '../data.js';
import { page, grid, small } from '../ui.js';

const PIM = 'https://vibrant-renewal-production-55cf.up.railway.app/dashboard';
export async function init() {
  const P = page('data', 'Data');
  const draw = async () => {
    const [S, ov, M, W, A, C] = await Promise.all([sales(), overview(), media(), web(), ads(), products()]), end = S.weeks[S.last].d1, crm = M.crm.reduce((a, r) => r.d > a ? r.d : a, ''), seen = Object.values(C.seen).flatMap((s) => Object.values(s).map((x) => x[2])).filter((d) => /^\d{4}-/.test(d)).sort().at(-1);
    const row = (name, what, to, state, how, link) => ({ name, what, to, state, how, link });
    P.set({
      period: `Sales to ${fdateY(end)}`, say: 'Everything the tool and KOR work with.', ask: 'What data do you have, up to which date, and what is missing? One short table.',
      kpis: [['Weeks of sales', n0(S.weeks.length), `from ${fdateY(S.weeks[0].d0)}`], ['Tickets with a card', share(1 - ov.checks.tickets_without_card), 'so linked to a customer'], ['Customers', n0(ov.model.customers), 'loyalty cards'], ['Products with a barcode', n0(C.list.length), 'on sale in 12 months']],
      todo: { title: 'Keep it fresh', rows: [{ t: 'Add the new till extract each week', s: 'Drop the Power BI file (.xlsx) in Ask KOR. Home and Sales update by themselves.', href: '#kor', go: 'Open Ask KOR' }] },
      how: [['Tills', '2025 before December and some of early 2026 hold mostly tickets with a promotion. The tool then compares promotion tickets on both sides.'], ['Where files go', 'A till file added in Ask KOR stays in this browser. KOR reads the rest from your private project.'], ['Personal data', 'The pages hold totals only. Card numbers appear only in lists you ask KOR for.']],
    });
    T.set([row('Till sales', 'Every ticket line, stores and e-shop', end, 'Loaded', 'Power BI extract, dropped in Ask KOR'), row('Customer file and tiers', 'Segment, preferred store, loyalty tier', '2026-12-16', 'Loaded', 'Insider export'), row('Contact lists', 'Who to contact and why', ov.as_of, 'Loaded', 'Recommendation engine'), row('Insider campaigns', 'Email, SMS, WhatsApp', crm, 'Loaded', 'Insider analytics export, dropped in Ask KOR'),
      row('Google Analytics', 'Website visits and orders', W?.as_of, 'Connected', 'Supermetrics, refresh on the Website page'), row('Meta Ads', 'Spend and results', A?.to, 'Connected', 'Meta’s own connector, read by KOR'), row('Competitor prices', 'Sephora and Nocibé', seen, 'Loaded', 'Read from their websites'), row('Google Drive', 'Your files', null, 'Connected', 'Read by KOR when you ask'), row('Google Ads', 'Spend and results', null, 'Not connected', 'Drop the daily export in Ask KOR'),
      row('Beauty PIM', 'Product sheets, ingredients, usage days', null, 'Optional', 'Can be connected once it is complete. Nothing here depends on it.', PIM)]);
  };
  const T = grid(P.table, { title: 'Sources', key: 'name', sort: null, show: 20, one: 'source', many: 'sources', cols: [{ k: 'name', l: 'Source', fixed: 1, f: (r) => small(r.link ? h('a', { href: r.link, target: '_blank', rel: 'noopener' }, r.name) : r.name, r.what) }, { k: 'to', l: 'Up to', n: 1, fixed: 1, f: (r) => r.to ? fdateY(r.to) : '—' }, { k: 'state', l: 'State', fixed: 1, f: (r) => h('span', { class: 'pill ' + ({ Loaded: 'live', Connected: 'live', Optional: 'opt' }[r.state] || '') }, r.state) }, { k: 'how', l: 'How it arrives', fixed: 1 }] });
  addEventListener('sales:new', draw); await draw();
}
