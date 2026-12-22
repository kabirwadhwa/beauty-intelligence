/* Meta Ads: what the budget bought, checked against Google Analytics and the tills. */
import { $, h, td, kpi, eur, eurS, n0, nS, share, fdate, fdateY, range, bars, segmented } from '../core.js';
import { columns, stacked } from '../charts.js';
import { ads } from '../data.js';

const MN = (m) => new Date(m + '-15T12:00:00Z').toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' });
export const per = (v, s) => s ? '€' + (v / s).toFixed(2) : '—';
const sum = (rows, k) => rows.reduce((a, r) => a + (r[k] || 0), 0);
const PLACE = { feed: 'feed', instagram_stories: 'stories', facebook_stories: 'stories', instagram_reels: 'reels', facebook_reels: 'reels', facebook_reels_overlay: 'banner over reels', instream_video: 'ad inside videos', facebook_notification: 'notifications', facebook_profile_feed: 'profile feed', threads_feed: 'feed' };
const cap1 = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const place = (r) => `${cap1(r.p)} ${PLACE[r.pos] || r.pos.replace(/_/g, ' ')}`;

/** "2026_image_34-on-49_1111-1119" reads "34 on 49, 11 Nov – 19 Nov". */
export function adName(n) {
  let s = n.replace(/^20\d\d_(image\+video|image|video|carousel|collection|catalogue)_/, ''), when = '';
  s = s.replace(/_(\d\d)(\d\d)-(\d\d)(\d\d)$/, (_, a, b, c, d) => { when = `${fdate(`2026-${a}-${b}`)} – ${fdate(`2026-${c}-${d}`)}`; return ''; });
  return [cap1(s.replace(/^-/, '').replace(/[_-]+/g, ' ').replace(/ xx$/, '').replace(/(\d)on(all|mup|fragrance|\d)/, '$1 on $2').replace(/\bmup\b/i, 'make-up').replace(/\s+/g, ' ').trim()), when];
}

/** The figures several places need: this page, the home page and the assistant. */
export function readout(A) {
  const C = A.compare, promo = A.campaigns.filter((c) => c.kind === 'promo'), launch = A.campaigns.filter((c) => c.kind === 'launch');
  const live = A.daily.filter((r) => r.spend > 0), last = live[live.length - 1].d;
  const after = A.daily.filter((r) => r.d > last);
  return { meta: C.val / C.spend, ga: C.ga_rev / C.spend, gap: C.val / C.ga_rev, launchShare: A.total.launch / A.total.spend, last, after,
    promo: { spend: sum(promo, 'spend'), val: sum(promo, 'val'), rev: sum(promo, 'ga_rev') }, launch: { spend: sum(launch, 'spend'), val: sum(launch, 'val'), rev: sum(launch, 'ga_rev'), clk: sum(launch, 'clk'), ses: sum(launch, 'ga_ses') } };
}

export async function init() {
  const A = await ads();
  if (!A) { $('#ad-title').textContent = 'No Meta Ads data yet'; $('#ad-body').hidden = true; return; }
  const R = readout(A), T = A.total, L = A.launches.filter((l) => l.till), B = A.blind;
  $('#ad-kick').textContent = `Meta Ads · ${range(A.from, A.to)}`;
  const tillSpend = sum(L, 'spend_in_tills'), extra = L.reduce((a, l) => a + l.till.extra, 0);
  $('#ad-title').textContent = L.length && extra < tillSpend * .5 ? `${share(R.launchShare)} of the ad budget went to brand launches that did not pay back at the tills` : `Meta Ads brought back ${per(A.compare.ga_rev, A.compare.spend)} per €1 in Google Analytics`;
  $('#ad-lede').textContent = `Marionnaud spent ${eurS(T.spend)} on Facebook and Instagram. Promotions did the selling. Meta credits itself with €${R.meta.toFixed(1)} of sales per €1; Google Analytics, which counts only the last click, sees €${R.ga.toFixed(2)}. The true figure is probably in between, and only a test can settle it.`;

  // nothing running
  const best = R.after.length ? R.after[R.after.length - 1] : null;
  if (best) {
    const wk = A.daily.filter((r) => r.d <= R.last).slice(-7);
    $('#ad-now').hidden = false;
    $('#ad-now').replaceChildren(h('b', {}, `No ad has run since ${fdate(R.last)}`),
      `The site took ${eurS(best.site_rev)} on ${fdate(best.d)} with no ads behind it. In their last seven days the promotion ads returned ${per(sum(wk, 'ga_rev'), sum(wk, 'spend'))} per €1 in Google Analytics, against ${per(A.compare.ga_rev, A.compare.spend)} over the whole period. Christmas demand helps, but that is when an ad is worth the most. Decide whether to switch them back on for the last days before Christmas, pointing to click and collect.`);
  }
  $('#ad-kpis').replaceChildren(kpi('Spent', eurS(T.spend), `${nS(T.clk)} link clicks`), kpi('Sales per €1, Meta', '€' + R.meta.toFixed(2), `Meta’s own count`), kpi('Sales per €1, GA4', '€' + R.ga.toFixed(2), 'last click only'),
    kpi('Spent on launches', eurS(T.launch), `${per(R.launch.rev, R.launch.spend)} per €1 in GA4`, 'act'), B.days.length ? kpi('Days without tracking', String(B.days.length), `${eurS(B.spend)} spent blind`, 'act') : null);

  // months
  const dark = new Set(B.days.map((d) => d.slice(0, 7)));
  stacked($('#ad-months'), A.months.map((m) => ({ x: MN(m.m), promo: m.spend - m.launch, launch: m.launch, tip: `${MN(m.m)}: ${eur(m.spend)} spent${m.launch ? `, of which ${eur(m.launch)} on launches` : ''}. Meta ${per(m.val, m.spend)} per €1` + (m.m > A.compare_from.slice(0, 7) ? `, GA4 ${per(m.ga_rev, m.spend)}` : '') })),
    [['promo', 'm-email'], ['launch', 'm-sms']], { label: 'Ad spend by month, promotions and brand launches' });
  $('#ad-mo tbody').replaceChildren(...A.months.map((m) => h('tr', {}, td(MN(m.m) + (m.m === A.to.slice(0, 7) ? ` (to ${+A.to.slice(8)})` : '')), td(eur(m.spend), 'n'), td(m.launch ? eur(m.launch) : '—', 'n'), td([per(m.val, m.spend), dark.has(m.m) ? ' *' : ''].join(''), 'n'), td(m.m > A.compare_from.slice(0, 7) ? per(m.ga_rev, m.spend) : '—', 'n'), td(nS(m.reach), 'n'), td(m.freq ? m.freq.toFixed(1) : '—', 'n'))));
  $('#ad-monote').textContent = `GA4 only reads the campaign tags from ${fdate(A.compare_from)}, so that month is left out.` + (dark.size ? ` * Meta’s figure is too low because its purchase tracking was down for part of the month.` : '');

  // launches
  $('#ad-launch').replaceChildren(...L.map((l) => {
    const t = l.till, sold = t.stores + t.eshop, box = h('div', { class: 'bars' });
    bars(box, [{ k: 'Spent on ads', v: l.spend_in_tills }, { k: 'Expected', v: t.expected }, { k: 'Actually sold', v: sold }], 'k', 'v', eurS); box.firstChild.classList.add('hl');
    return h('section', {}, h('h3', {}, l.n), box,
      h('p', {}, t.extra > 0 ? `About ${eurS(t.extra)} more than expected at the tills, stores and e-shop together, for ${eurS(l.spend_in_tills)} of ads.` : `${eurS(-t.extra)} less than expected at the tills, for ${eurS(l.spend_in_tills)} of ads.`),
      h('p', { class: 'muted sm' }, `Tills count ${l.what}, ${range(l.from, l.till_to)}.` + (t.days < t.days_ads ? ` The ads ran to ${fdate(l.to)} for ${eurS(l.spend)} in all, but the tills after ${fdate(l.till_to)} are not loaded.` : '')));
  }));
  const vid = A.placements.filter((r) => r.kind === 'launch' && /instream|overlay/.test(r.pos));
  $('#ad-why').textContent = `Expected sales are what the same products sold in the weeks before, raised by the growth of all till sales. Two reasons stand out. Of 100 clicks on launch ads, GA4 sees ${Math.round(R.launch.ses / R.launch.clk * 100)} visits, against ${Math.round((A.compare.ga_ses - R.launch.ses) / sum(A.daily.filter((r) => r.d >= A.compare_from), 'clk') * 100 / (1 - R.launch.clk / sum(A.daily.filter((r) => r.d >= A.compare_from), 'clk')))} for promotions. And ${eurS(sum(vid, 'spend'))} went to banners over reels and ads inside other videos, where about ${Math.max(1, Math.round(sum(vid, 'land') / sum(vid, 'clk') * 100))} click in 100 opens the page: mostly accidental taps. A launch can also build awareness that tills do not show within weeks, and a brand may have paid for part of it.`;

  // campaigns
  $('#ad-camp tbody').replaceChildren(...A.campaigns.map((c) => h('tr', {}, h('td', { class: 'cn' }, c.n, h('small', {}, `${c.kind === 'launch' ? 'Launch' : 'Promotion'} · ${range(c.d0, c.d1)}`)), td(eur(c.spend), 'n'), td(per(c.val, c.spend), 'n'), td(c.d1 < A.compare_from || c.d0 < A.compare_from && c.d1 < '2026-05' ? '—' : per(c.ga_rev, c.spend), 'n'), td(c.d0 < A.compare_from && c.d1 < '2026-05' ? '—' : share(c.ga_ses / c.clk), 'n'))));

  // tracking
  if (B.days.length) {
    const d0 = B.days[0], d1 = B.days[B.days.length - 1], near = A.daily.filter((r) => r.d >= shift(d0, -14) && r.d <= shift(d1, 14)), set = new Set(B.days);
    $('#ad-blindtxt').textContent = `From ${fdate(d0)} to ${fdate(d1)}, Meta recorded no purchase at all while the site took ${n0(B.site_tx)} orders. ${eurS(B.spend)} was spent in those days. Meta steers ads towards people likely to buy, and for two weeks it had nothing to steer by, right before Black Friday. It also makes that month look worse than it was.`;
    columns($('#ad-blind'), near.map((r) => ({ x: fdate(r.d), v: set.has(r.d) ? null : r.buy, tip: `${fdate(r.d)}: ${n0(r.buy)} purchases seen by Meta, ${n0(r.site_tx)} orders on the site, ${eur(r.spend)} spent` })), { fmt: (v) => Math.round(v), label: 'Purchases recorded by Meta per day around the outage' });
  } else $('#ad-blindbox').hidden = true;

  // placements and people, promotions only: launches would distort both
  const P = A.placements.filter((r) => r.kind === 'promo' && r.spend >= 5000).map((r) => ({ k: place(r), v: r.val / r.spend, tip: `${eur(r.spend)} spent` })).sort((a, b) => b.v - a.v);
  bars($('#ad-place'), P, 'k', 'v', (v) => '€' + v.toFixed(1));
  const ages = {}; for (const r of A.people) if (r.kind === 'promo' && r.age !== 'Unknown') { const o = ages[r.age] ||= { spend: 0, val: 0 }; o.spend += r.spend; o.val += r.val; }
  bars($('#ad-age'), Object.keys(ages).sort().map((k) => ({ k: k.replace('-', '–'), v: ages[k].val / ages[k].spend, tip: `${eur(ages[k].spend)} spent` })), 'k', 'v', (v) => '€' + v.toFixed(1));
  const V = A.visitors;
  if (V) $('#ad-people').textContent = `${share(V.returning.tx / (V.returning.tx + V.new.tx))} of the orders GA4 credits to these ads came from people who had already visited the site, and ${share(V.new.tx / (V.returning.tx + V.new.tx))} from new visitors. The remarketing ads report the highest return partly because they reach people who were coming anyway.`;

  // ads
  const tagged = (r) => r.ga_ses >= 50; let sort = 'ga';
  const draw = () => {
    const key = { ga: (r) => tagged(r) ? r.ga_rev / r.spend : -1, low: (r) => tagged(r) ? -r.ga_rev / r.spend : -1e9, spend: (r) => r.spend }[sort];
    const rows = A.ads.filter((r) => r.spend >= 1500).sort((a, b) => key(b) - key(a)).slice(0, 15);
    $('#ad-ads tbody').replaceChildren(...rows.map((r) => { const [n, when] = adName(r.n); return h('tr', {}, h('td', { class: 'cn', title: r.n }, n, h('small', {}, [r.fmt, when].filter(Boolean).join(' · '))), td(eur(r.spend), 'n'), td(per(r.val, r.spend), 'n'), td(tagged(r) ? per(r.ga_rev, r.spend) : 'no tag', 'n'), td(tagged(r) ? share(r.ga_ses / r.clk) : '—', 'n')); }));
  };
  segmented($('#ad-sort'), sort, (v) => { sort = v; draw(); }); draw();
  const un = A.ads.filter((r) => !tagged(r));
  $('#ad-adnote').textContent = `Ads with at least €1,500 of spend. ${eurS(sum(un, 'spend'))} of ads could not be matched in GA4 because their link carried no tag, or a different name.`;

  $('#ad-moves').replaceChildren(...[
    ['Put launches on a sales target', 'Agree the till result with the brand before the campaign. Send clicks to a page with an offer or a gift, and switch off banners over reels and ads inside videos.'],
    ['Put an alarm on the purchase signal', 'If Meta records no purchase for a day while the site sells, someone gets a message that morning. Have the add-to-cart and checkout events checked too: since the outage they have fired almost equally often, which is not how shoppers behave.'],
    ['Test what ads really add', 'Hide ads from a random share of people for four weeks and compare sales. Meta offers this as a conversion lift study. Until then, do not add Meta’s sales to the e-shop’s.'],
    ['Stop paying for people who come anyway', 'Leave recent customers out of the promotion ads and reach them by email or SMS. Judge Meta on new customers.'],
    ['Name every ad the same way in its link', 'GA4 can then follow each creative, not only the campaign.']].map(([a, b]) => h('li', {}, h('b', {}, a), h('p', {}, b))));
  $('#ad-method').textContent = `Read from the ad account “${A.account}” through Meta’s official connector, read only. The account’s regular spend starts in April 2026, so there is no last year to compare with; earlier campaigns ran in other accounts. Meta’s sales follow its own attribution setting for each campaign. GA4 revenue is last click. Tills are net of discounts, VAT included. Neither ads nor GA4 sees store sales, except in the two till checks above.`;
}
const shift = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
