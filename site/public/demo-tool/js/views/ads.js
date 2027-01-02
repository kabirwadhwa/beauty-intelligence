/* Meta Ads: what the budget bought, checked against Google Analytics and the tills. */
import { h, eur, eurS, n0, nS, share, fdate, range, bars } from '../core.js';
import { stacked } from '../charts.js';
import { ads } from '../data.js';
import { page, grid, small, chart, pair, choice } from '../ui.js';
import { TABS } from './crm.js';

const MN = (m) => new Date(m + '-15T12:00:00Z').toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' }), per = (v, s) => s ? '€' + (v / s).toFixed(2) : '—', sum = (rows, k) => rows.reduce((a, r) => a + (r[k] || 0), 0), cap1 = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const PLACE = { feed: 'feed', instagram_stories: 'stories', facebook_stories: 'stories', instagram_reels: 'reels', facebook_reels: 'reels', facebook_reels_overlay: 'banner over reels', instream_video: 'ad inside videos', facebook_notification: 'notifications', facebook_profile_feed: 'profile feed', threads_feed: 'feed' };
/** "2026_image_two-for-one_1111-1119" reads "Two for one, 11 Nov – 19 Nov". */
function adName(n) {
  let s = n.replace(/^20\d\d_(image\+video|image|video|carousel|collection|catalogue)_/, ''), when = '';
  s = s.replace(/_(\d\d)(\d\d)-(\d\d)(\d\d)$/, (_, a, b, c, d) => { when = `${fdate(`2026-${a}-${b}`)} – ${fdate(`2026-${c}-${d}`)}`; return ''; });
  return [cap1(s.replace(/^-/, '').replace(/[_-]+/g, ' ').replace(/ xx$/, '').replace(/(\d)on(all|mup|fragrance|\d)/, '$1 on $2').replace(/\bmup\b/i, 'make-up').replace(/\s+/g, ' ').trim()), when];
}
export function readout(A) {
  const C = A.compare, promo = A.campaigns.filter((c) => c.kind === 'promo'), launch = A.campaigns.filter((c) => c.kind === 'launch');
  return { meta: C.val / C.spend, ga: C.ga_rev / C.spend, launchShare: A.total.launch / A.total.spend, last: A.daily.filter((r) => r.spend > 0).at(-1).d, promo: { spend: sum(promo, 'spend'), rev: sum(promo, 'ga_rev') }, launch: { spend: sum(launch, 'spend'), rev: sum(launch, 'ga_rev') } };
}
export async function init() {
  const A = await ads(), P = page('marketing-ads', 'Marketing', TABS); if (!A) { P.set({ say: 'No Meta Ads data loaded yet.' }); return; }
  const R = readout(A), T = A.total, L = A.launches.filter((l) => l.till), B = A.blind, dark = B.days.length;
  const place = A.placements.filter((r) => r.kind === 'promo' && r.spend >= 5000).map((r) => ({ k: `${cap1(r.p)} ${PLACE[r.pos] || r.pos.replace(/_/g, ' ')}`, v: r.val / r.spend, tip: `${eur(r.spend)} spent` })).sort((a, b) => b.v - a.v);
  P.set({
    period: range(A.from, A.to), ask: 'What do our Meta ads really bring? Compare Meta’s claim, Google Analytics and our own till sales by campaign, and say where to put the next €10,000.',
    say: `For each €1 spent, Meta claims €${R.meta.toFixed(1)} of sales and Google Analytics sees €${R.ga.toFixed(2)}. Launches took ${share(R.launchShare)} of the budget and sold little.`,
    kpis: [['Spent', eurS(T.spend), `${nS(T.clk)} clicks`], ['Sales per €1, Meta', '€' + R.meta.toFixed(2), 'its own claim'], ['Sales per €1, Google Analytics', '€' + R.ga.toFixed(2), 'last online click'], ['Spent on launches', eurS(T.launch), `€${(R.launch.rev / R.launch.spend).toFixed(2)} back per €1`]],
    chart: { title: 'Ad spend by month', key: [['k-email', 'Promotions'], ['k-hot', 'Brand launches']], draw: (b) => stacked(b, A.months.map((m) => ({ x: MN(m.m), promo: m.spend - m.launch, launch: m.launch, tip: `${MN(m.m)}: ${eur(m.spend)} spent${m.launch ? `, ${eur(m.launch)} on launches` : ''}. Meta ${per(m.val, m.spend)} per €1${m.m > A.compare_from.slice(0, 7) ? `, Google Analytics ${per(m.ga_rev, m.spend)}` : ''}` })), [['promo', 'm-email'], ['launch', 'm-sms']], { label: 'Ad spend by month, promotions and launches' }) },
    todo: { rows: [{ t: 'Give each launch a till target', s: `${L.length} launches checked at the tills: ${eurS(sum(L, 'spend_in_tills'))} of ads, sales ${(() => { const x = L.reduce((a, l) => a + l.till.extra, 0); return x >= 0 ? eurS(x) + ' above' : eurS(-x) + ' below'; })()} expected.` }, dark ? { t: 'Put an alarm on the purchase signal', s: `Meta recorded no purchase for ${dark} days, from ${fdate(B.days[0])} to ${fdate(B.days.at(-1))}.`, v: eurS(B.spend) + ' spent blind' } : null, { t: 'Test what ads really add', s: 'Hide ads from a share of people for four weeks and compare sales.' }].filter(Boolean) },
    more: [h('h2', {}, 'Launches at the tills, and best placements'), pair(chart({ title: 'Launches: ads against till sales', bars: 1, note: 'Expected is what the same products sold in the weeks before, raised by the growth of all sales.', draw: (b) => bars(b, L.flatMap((l) => [{ k: `${l.n.split(' ')[0]}: ads`, v: l.spend_in_tills }, { k: `${l.n.split(' ')[0]}: expected`, v: l.till.expected }, { k: `${l.n.split(' ')[0]}: sold`, v: l.till.stores + l.till.eshop }]), 'k', 'v', eurS) }),
      chart({ title: 'Promotions: Meta sales per €1, by placement', bars: 1, note: 'Use it to compare placements with each other, not as the true return.', draw: (b) => bars(b, place, 'k', 'v', (v) => '€' + v.toFixed(1)) }))],
    how: [['Meta', 'Any order within days of a click or view, by its own rules.'], ['Google Analytics', `Only when the ad was the last thing clicked, online. Read from ${fdate(A.compare_from)}, when the links got their tags.`], ['Account', `${A.account}, read only. Regular spend starts in April 2026, so there is no last year.`], ['Tills', 'Net sales with VAT, stores and e-shop.']],
  });
  const old = (c) => c.d0 < A.compare_from && c.d1 < '2026-05', tagged = (r) => r.ga_ses >= 50;
  const camp = A.campaigns.map((c, i) => ({ id: 'c' + i, n: c.n, s: `${c.kind === 'launch' ? 'Launch' : 'Promotion'} · ${range(c.d0, c.d1)}`, spend: c.spend, meta: c.val / c.spend, ga: old(c) ? null : c.ga_rev / c.spend, land: old(c) ? null : c.ga_ses / c.clk })), one = A.ads.filter((r) => r.spend >= 1500).map((r, i) => { const [n, when] = adName(r.n); return { id: 'a' + i, n, s: [r.fmt, when].filter(Boolean).join(' · '), spend: r.spend, meta: r.val / r.spend, ga: tagged(r) ? r.ga_rev / r.spend : null, land: tagged(r) ? r.ga_ses / r.clk : null }; });
  const G = grid(P.table, { title: 'Results', key: 'id', sort: 'spend', search: 'Search', file: 'meta_ads.csv', text: (r) => r.n + ' ' + r.s, cols: [{ k: 'n', l: 'Name', f: (r) => small(r.n, r.s) }, { k: 'spend', l: 'Spent', n: 1, f: (r) => eur(r.spend) }, { k: 'meta', l: 'Per €1, Meta', n: 1, f: (r) => '€' + r.meta.toFixed(2) }, { k: 'ga', l: 'Per €1, Google Analytics', n: 1, f: (r) => r.ga == null ? '—' : '€' + r.ga.toFixed(2) }, { k: 'land', l: 'Clicks that became visits', n: 1, f: (r) => share(r.land) }] });
  let view = 'camp'; const show = () => G.set(view === 'camp' ? camp : one, { o: { one: view === 'camp' ? 'campaign' : 'ad', many: view === 'camp' ? 'campaigns' : 'ads', note: view === 'ads' ? 'Ads of €1,500 or more. A dash means the link had no tag.' : '', tools: [choice('Show', [['camp', 'Campaigns'], ['ads', 'Ads']], view, (v) => { view = v; show(); })] } }); show();
}
