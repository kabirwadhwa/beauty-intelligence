/* Data: what the tool knows, how fresh it is, and what can be connected. */
import { h, n0, share, fdateY, ASK, BRAND } from '../core.js';
import { sales, overview, media, web, ads, products } from '../data.js';
import { page, grid, small } from '../ui.js';

export async function init() {
  const P = page('data', 'Data');
  const draw = async () => {
    const [S, ov, M, W, A, C] = await Promise.all([sales(), overview(), media(), web(), ads(), products()]), end = S.weeks[S.last].d1, crm = M.crm.reduce((a, r) => r.d > a ? r.d : a, ''), seen = Object.values(C.seen).flatMap((s) => Object.values(s).map((x) => x[2])).filter((d) => /^\d{4}-/.test(d)).sort().at(-1);
    const row = (name, what, to, state, how, link) => ({ name, what, to, state, how, link });
    P.set({
      period: `Sales to ${fdateY(end)}`, say: `Everything the tool and ${BRAND} work with.`, ask: 'What data do you have, up to which date, and what is missing? One short table.',
      kpis: [['Weeks of sales', n0(S.weeks.length), `from ${fdateY(S.weeks[0].d0)}`], ['Tickets with a card', share(1 - ov.checks.tickets_without_card), 'so linked to a customer'], ['Customers', n0(ov.model.customers), 'loyalty cards'], ['Products with a barcode', n0(C.list.length), 'on sale in 12 months']],
      todo: { title: 'Keep it fresh', rows: [{ t: 'Add the new till extract each week', s: `Drop the weekly till export in ${ASK}. Home and Sales update by themselves.`, href: '#ask', go: `Open ${ASK}` }] },
      how: [['Demo data', 'The retailer, its stores, brands, products, customers and every figure here are made up. The pages and the calculations are those of the live tool.'], ['Personal data', `The pages hold totals only. Card numbers appear only in lists you ask ${BRAND} for.`]],
    });
    T.set([row('Till sales', 'Every ticket line, stores and e-shop', end, 'Loaded', `Weekly till export, dropped in ${ASK}`), row('Customer file and tiers', 'Segment, preferred store, loyalty tier', ov.as_of, 'Loaded', 'Insider export'), row('Contact lists', 'Who to contact and why', ov.as_of, 'Loaded', 'Recommendation engine'), row('Insider campaigns', 'Email, SMS, WhatsApp', crm, 'Loaded', `Insider analytics export, dropped in ${ASK}`),
      row('Google Analytics', 'Website visits and orders', W?.as_of, 'Connected', 'Google Analytics connection'), row('Meta Ads', 'Spend and results', A?.to, 'Connected', `Meta’s own connector, read by ${BRAND}`), row('Competitor prices', 'Two rivals', seen, 'Loaded', 'Read from their websites'), row('Google Ads', 'Spend and results', null, 'Not connected', `Drop the daily export in ${ASK}`)]);
  };
  const T = grid(P.table, { title: 'Sources', key: 'name', sort: null, show: 20, one: 'source', many: 'sources', cols: [{ k: 'name', l: 'Source', fixed: 1, f: (r) => small(r.link ? h('a', { href: r.link, target: '_blank', rel: 'noopener' }, r.name) : r.name, r.what) }, { k: 'to', l: 'Up to', n: 1, fixed: 1, f: (r) => r.to ? fdateY(r.to) : '—' }, { k: 'state', l: 'State', fixed: 1, f: (r) => h('span', { class: 'pill ' + ({ Loaded: 'live', Connected: 'live' }[r.state] || '') }, r.state) }, { k: 'how', l: 'How it arrives', fixed: 1 }] });
  await draw();
}
