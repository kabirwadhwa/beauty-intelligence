/* What the data says: the findings, each joining at least two sources. */
import { $, h, J, kpi, chg, bars, eur, eurS, n0, nS, pct, pctS, share, fdate, fdateY, wday, addD, range, brandName, axeName, calm } from '../core.js';
import { columns, curve } from '../charts.js';
import { sales, web, ads } from '../data.js';
import { readout } from './ads.js';

function hb(rows, fmt, hl) {
  const box = h('div', { class: 'bars sub' }); bars(box, rows, 'k', 'v', fmt);
  [...box.children].forEach((el, i) => { if (hl && hl(rows[i])) el.classList.add('hl'); el.title = rows[i].tip || ''; });
  return box;
}
const P0 = (v) => share(v), P1 = (v) => share(v, 1);
const eurM = (v) => '€' + (v / 1e6).toFixed(v >= 1e7 ? 0 : 1) + 'M';
const signed = (p) => `${p < 0 ? 'down' : 'up'} ${Math.abs(p).toFixed(1)}%`;
function insBlock(no, id, title, paras, figs, move, uses, caveat, chartEl) {
  return h('article', { class: 'ins', id: 'ins-' + id },
    h('div', {}, h('p', { class: 'num' }, 'Finding ' + no), h('h3', {}, title), ...paras.map((t) => h('p', {}, t)),
      move ? h('div', { class: 'move' }, h('b', {}, 'The move'), move) : null,
      h('div', { class: 'uses' }, 'Combines ', ...uses.map((u) => h('span', {}, u))), caveat ? h('p', { class: 'caveat' }, caveat) : null),
    h('div', {}, figs ? h('div', { class: 'figs' }, ...figs) : null, chartEl));
}

export async function init() {
  const I = await J('insights'), w = I.window;
  const q4 = I.q4, g = Object.fromEntries(I.q4_groups.map((r) => [r.g, r]));
  const nc = I.new_curve, at = (d) => nc.pts.find((p) => p[0] >= d)[1];
  const r30 = at(28), r90 = at(91), r180 = nc.pts[nc.pts.length - 1][1];
  const one = I.days.find((d) => d.k === 1), allN = I.days.reduce((a, d) => a + d.n, 0), allV = I.days.reduce((a, d) => a + d.net, 0);
  const pc = (p, ch) => I.pace.find((r) => r.p === p && r.ch === ch);
  const tyN = I.pace.filter((r) => r.p === 'ty').reduce((a, r) => a + r.net, 0), lyN = I.pace.filter((r) => r.p === 'ly').reduce((a, r) => a + r.net, 0);
  const st = (p) => pct(pc('ty', p).net, pc('ly', p).net), dr = (p, ch) => -pc(p, ch).disc / pc(p, ch).gross;
  const mo = (rows) => (ch) => { const f = (p) => rows.filter((r) => r.p === p && (!ch || r.ch === ch)).reduce((a, r) => a + r.net, 0); return pct(f('ty'), f('ly')); }, oct = mo(I.pace_oct), nov = mo(I.pace_nov);
  const om = Object.fromEntries(I.omni.map((r) => [r.g, r])), both = om['Store + e-shop'], so = om['Store only'];
  const inst = I.inst.find((r) => r.i), noinst = I.inst.find((r) => !r.i), fi = I.first_inst.find((r) => r.i);
  const qv = I.quiet.find((r) => r.t === 'Privilege VIP'), qd = I.quiet.find((r) => r.t === 'Privilege Diamond');
  const cg = Object.fromEntries(I.crm_groups.map((r) => [r.g, r])), rpk = (r) => r.rev / r.dlv * 1000;
  const ga = { ...I.ga4, ...(await online()) }, gach = Object.fromEntries(ga.ch.map((c) => [c.ch, c]));
  const oneRetVal = g['1 visit'].y / g['1 visit'].r;

  // value at stake
  const V = [
    { id: 'second', t: 'Win the second visit', s: `+5 pts on ${nS(nc.n)} new customers × ${eur(I.rep_value.after)} they spend after visit one`, v: nc.n * .05 * I.rep_value.after },
    { id: 'christmas', t: 'Bring back last Christmas’s one-timers', s: `5% of ${nS(I.q4_onevisit_gone.n)} single-visit shoppers not seen since × ${eur(oneRetVal)}`, v: I.q4_onevisit_gone.n * .05 * oneRetVal },
    { id: 'stores', t: 'Lift the weakest quarter of stores to median', s: `${nS(I.store_gap.cust)} more returning customers × ${eur(I.ret_value)}`, v: I.store_gap.cust * I.ret_value },
    { id: 'vip', t: 'Re-engage quiet VIP & Diamond members', s: `a quarter of ${nS(qv.q + qd.q)} top-tier members silent since summer, at their 2026 spend`, v: .25 * (qv.net + qd.net) },
  ];
  V.sort((a, b) => b.v - a.v);
  const tot = V.reduce((a, r) => a + r.v, 0), vmax = Math.max(...V.map((r) => r.v));
  $('#in-stake').replaceChildren(...V.map((r, i) => h('a', { class: 'sk', href: '#insights', onclick: (e) => { e.preventDefault(); $('#ins-' + r.id).scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' }); } },
    h('span', { class: 'no' }, String(i + 1).padStart(2, '0')), h('span', { class: 'w' }, h('b', {}, r.t), h('small', {}, r.s)), h('span', { class: 'tr' }, h('i', { style: `width:${r.v / vmax * 100}%` })), h('span', { class: 'v' }, eurM(r.v)))),
    h('div', { class: 'sk tot' }, h('span'), h('span', { class: 'w' }, h('b', {}, 'Together'), h('small', {}, 'before any new customer is acquired')), h('span', { class: 'tr', style: 'background:none' }), h('span', { class: 'v' }, eurM(tot))));

  $('#in-title').textContent = `Marionnaud doesn’t have a traffic problem. It has a second-visit problem.`;
  $('#in-lede').textContent = `${P0(one.n / allN)} of the ${nS(allN)} card holders who shopped in 2026 came on a single day. Only ${P0(r90)} of new customers return within three months, and half of last Christmas’s shoppers had not come back by ${fdate(w.year_to)}. Everything that separates a €100 customer from a €500 one happens after the first ticket: a second category, a second channel, a spa treatment, a store team that follows up. Ten findings, each built by joining at least two of the sources below.`;
  $('#in-kick').textContent = `Cross-data insights · data to ${fdateY(I.as_of)}`;
  $('#in-srcs').replaceChildren(...[['Till 2026', `${nS(I.totals.tickets)} tickets`], ['Till Q4 2025', `${nS(I.q4tot.tickets)} tickets`], ['Customer file', 'RFM + preferred store'], ['Loyalty tiers', '3.74M profiles'], ['Insider', `${n0(I.crm_groups.reduce((a, r) => a + r.n, 0))} 2026 campaigns`], ['GA4', 'Nov–Dec sessions & revenue'], ['Product catalogue', 'category & brand']].map(([a, b]) => h('span', {}, h('b', {}, a), ' · ', b)));

  const L = $('#in-list'); L.replaceChildren();
  const fig = (cls) => h('div', { class: 'fig ' + (cls || '') });

  // 1 second visit
  const f1 = fig();
  L.append(insBlock(1, 'second', `Two in three new customers never make a second visit, and the first two weeks decide the most`,
    [`Of ${nS(nc.n)} customers whose first 2026 ticket fell between ${fdate(w.new_from)} and ${fdate(w.new_to)} (and who had not bought in Q4 2025), ${P0(r30)} were back within 30 days, ${P0(r90)} within 90 and ${P0(r180)} within 180. The first two weeks bring back as many customers as the following four; after that, returns trickle in at a slowly falling rate.`,
     `It matters because the second visit is where value comes from. Single-day customers are ${P0(one.n / allN)} of the base but ${P0(one.net / allV)} of sales. Customers who did come back spent ${eur(I.rep_value.after)} more in the year on top of a ${eur(I.rep_value.first)} first ticket.`],
    [kpi('Back in 30 days', P0(r30)), kpi('Back in 180 days', P0(r180), null, 'act'), kpi('Spent after visit one', eur(I.rep_value.after), 'by those who returned')],
    'A day-3 to day-30 sequence for every first-time customer (thank-you from their store, sample of a second category, a reason to come back within the month) with a 10% holdout to prove it. The Second visit list in Audiences holds the customers to start with.',
    ['Till 2026', 'Till Q4 2025'], `New = no ticket in Q4 2025 and first 2026 ticket ${range(w.new_from, w.new_to)}, so every customer has 180 days of history. Some may have bought before October 2025.`,
    h('figure', { class: 'chart' }, h('figcaption', {}, h('b', {}, 'Share of new customers back, by days since first visit')), f1)));
  curve(f1, nc.pts, { yfmt: P0, say: (p) => `Day ${p[0]}: ${P1(p[1])} are back`, ymax: .4, xticks: [[0, 'Day 0'], [42, '42'], [91, '91'], [140, '140'], [182, '182']], marks: [[28, P0(r30) + ' by day 30'], [91, P0(r90) + ' by day 90']], label: 'Cumulative share of new customers who returned' });

  // 2 christmas cohort
  const rows2 = ['3+ visits', '2 visits', '1 visit', 'Store + e-shop', 'Store only', 'E-shop only', 'Own use, 1 visit', 'Gift sets, 1 visit'].map((k) => ({ k, v: g[k].r, tip: `${n0(g[k].n)} customers, ${eur(g[k].q4)} at Christmas` }));
  const c2 = h('div', {}, h('h4', {}, `Bought again in 2026 (to ${fdate(w.year_to)}), by how they shopped at Christmas 2025`), hb(rows2, P0, (r) => r.v < .45));
  L.append(insBlock(2, 'christmas', `Half of last Christmas’s ${nS(q4.n)} shoppers did not come back in 2026, and gift buyers are the leakiest`,
    [`Between ${fdate(w.season_from)} and ${fdateY(w.season_to)}, ${n0(q4.n)} card holders spent ${eurM(q4.net)}. By ${fdateY(w.year_to)} only ${P0(q4.back / q4.n)} had bought again. The split is stark: ${P0(g['3+ visits'].r)} of those who came three times returned, against ${P0(g['1 visit'].r)} of one-visit shoppers, and just ${P0(g['Gift sets, 1 visit'].r)} of one-visit gift-set buyers.`,
     `${nS(I.q4_onevisit_gone.n)} single-visit Christmas shoppers, worth ${eurM(I.q4_onevisit_gone.net)} last season, had not been seen by then. E-shop-only shoppers returned at ${P0(g['E-shop only'].r)}, store-only at ${P0(g['Store only'].r)}, and those who used both at ${P0(g['Store + e-shop'].r)}.`],
    null,
    'Treat this December’s gift buyers as a new cohort from day one: capture who they are buying for, hand them an own-use reason to come back in January (sample, spa voucher, double points on a first self-purchase), and get a second December visit from anyone with only one so far.',
    ['Till Q4 2025', 'Till 2026', 'Product catalogue'], `Gift sets = any “coffret” line in the Christmas basket. Returns are measured to ${fdateY(w.year_to)}, before this year’s Christmas season.`, c2));

  // 3 christmas 2026 pacing
  const SW = await sales(), lw = SW.last, [LT, LR] = SW.pair(lw, SW.ly(lw)), ls = LR && pct(LT.store, LR.store), le = LR && pct(LT.eshop, LR.eshop);
  const turn = LR ? ` In the latest week (${range(SW.weeks[lw].d0, SW.weeks[lw].d1)}) stores were ${pctS(ls)} and the e-shop ${pctS(le)}${ls < le && st('Stores') > st('E-shop') ? ', so stores are now the bigger worry' : ''}.` : '';
  const f3 = fig('tall');
  L.append(insBlock(3, 'pace', `Christmas 2026 is ${signed(pct(tyN, lyN))} so far, and online is falling fastest`,
    [`From ${fdate(w.pace_from)} to ${fdate(w.pace_to)}, net sales were ${eurM(tyN)} against ${eurM(lyN)} on the same weekdays last year. Stores are ${pctS(st('Stores'))}; the e-shop is ${pctS(st('E-shop'))} (${eurS(pc('ty', 'E-shop').net - pc('ly', 'E-shop').net)}).${turn} Before that, counting tickets with a promotion only, October was ${pctS(oct())} (e-shop ${pctS(oct('E-shop'))}) and November ${pctS(nov())} (e-shop ${pctS(nov('E-shop'))}).`,
     `GA4, a completely separate source, tells the same story: online revenue ${pctS(pct(ga.rev, ga.rev_ly))} from 1 November, with sessions ${pctS(pct(ga.s, ga.s_ly))}. Direct traffic revenue is ${pctS(pct(gach.Direct.rev, gach.Direct.rev_ly))} and organic search ${pctS(pct(gach['Organic Search'].rev, gach['Organic Search'].rev_ly))}, while paid search is flat. Discounts are shallower than last year (stores ${P0(dr('ty', 'Stores'))} of gross vs ${P0(dr('ly', 'Stores'))}, e-shop ${P0(dr('ty', 'E-shop'))} vs ${P0(dr('ly', 'E-shop'))}), which protects margin but costs volume online, where shoppers compare.`],
    [kpi('Stores', pctS(st('Stores')), eurS(pc('ty', 'Stores').net)), kpi('E-shop (till)', pctS(st('E-shop')), eurS(pc('ty', 'E-shop').net), 'act'), kpi('Online (GA4)', pctS(pct(ga.rev, ga.rev_ly)), 'since 1 Nov')],
    (LR && ls < le ? 'Work on both. In stores, find out what changed in the latest week. Online, re-target' : 'Put the remaining effort online: re-target') + ' this year’s e-shop browsers and last year’s e-shop-only gift buyers (they are the least loyal group in finding 2), and check that the shallower online discount is a choice, not an accident of the offer calendar.',
    ['Till 2026', 'Till December 2025', 'GA4'], `Same weekdays, ${range(w.pace_from, w.pace_to)} against ${range(addD(w.pace_from, -364), addD(w.pace_to, -364))}. Net, VAT included, after discounts and returns, gift cards excluded. Both years come from complete daily extracts; loyalty cashback is counted as a payment. October and November 2025 exist only without their full-price tickets, so those two months compare promotion tickets on both sides. In December the same method gives ${pctS(I.promo_basis.promo * 100)} instead of ${pctS(I.promo_basis.all * 100)}, so it reads slightly too low.`,
    h('figure', { class: 'chart' }, h('figcaption', {}, h('b', {}, 'Net sales by day'), h('span', { class: 'key' }, h('span', {}, h('i', { class: 'k-ty' }), '2026'), h('span', {}, h('i', { class: 'k-ly' }), 'Same weekday 2025'))), f3)));
  columns(f3, I.pace_daily.map((r) => { const d = addD(w.pace_from, r.i); return { x: `${wday(d)} ${+d.slice(8)}`, v: r.ty, ref: r.ly, tip: `${wday(d)} ${fdate(d)}: ${eur(r.ty)} · last year ${eur(r.ly)} (${pctS(pct(r.ty, r.ly))})` }; }), { gap: 44, label: 'Daily net sales, December 2026 against 2025' });

  // 4 omnichannel
  const rows4 = I.omni_tier.map((r) => ({ k: r.t.replace('Privilege ', ''), v: r.r, tip: n0(r.n) + ' active members' }));
  L.append(insBlock(4, 'omni', `Customers who use both the store and the e-shop are worth ${(both.avg / so.avg).toFixed(1)}× a store-only customer`,
    [`Only ${P0(both.n / (both.n + so.n + om['E-shop only'].n))} of 2026 customers (${nS(both.n)}) bought in both channels, yet they made ${P0(both.net / (both.net + so.net + om['E-shop only'].net))} of card sales: ${eur(both.avg)} each over ${both.visits.toFixed(1)} visits, against ${eur(so.avg)} and ${so.visits.toFixed(1)} for store-only.`,
     `It’s the same in last year’s cohort: ${P0(g['Store + e-shop'].r)} of two-channel Christmas shoppers came back, against ${P0(g['Store only'].r)} for store-only. And it climbs with tier: ${P0(I.omni_tier[0].r)} of Privilege members use both, ${P0(I.omni_tier[2].r)} of Diamonds.`],
    [kpi('Store + e-shop', eur(both.avg), `${both.visits.toFixed(1)} visits`, 'act'), kpi('Store only', eur(so.avg), `${so.visits.toFixed(1)} visits`), kpi('E-shop only', eur(om['E-shop only'].avg), `${om['E-shop only'].visits.toFixed(1)} visits`)],
    'Make the second channel the goal of the first-visit journey: e-shop account and wishlist at the till, click & collect and stock-check in store for online shoppers. Measure channel crossing per store.',
    ['Till 2026', 'Loyalty tiers', 'Till Q4 2025'], 'Association, not proof of cause: heavy buyers naturally touch more channels. A holdout test on a cross-channel nudge would settle how much is causal.',
    h('div', {}, h('h4', {}, 'Share of active members using both channels, by tier'), hb(rows4, P0, (r) => r.k === 'Member'))));

  // 5 gateway category & brand
  const ax = I.gate_axe.map((r) => ({ k: axeName(r.k), v: r.r, tip: `${n0(r.n)} new customers started here` }));
  const br = I.gate_brand.filter((r) => r.k.length > 2), brRows = [...br.slice(0, 5), ...br.slice(-5)].map((r) => ({ k: brandName(r.k), v: r.r, tip: `${n0(r.n)} new customers started with this brand` }));
  const fra = I.gate_axe.find((r) => r.k === 'ALCOOL'), soin = I.gate_axe.find((r) => r.k === 'SOIN'), nAll = I.gate_axe.reduce((a, r) => a + r.n, 0);
  L.append(insBlock(5, 'gateway', `What a customer buys first predicts whether they come back: skincare starters return ${(soin.r / fra.r).toFixed(1)}× more than fragrance`,
    [`${P0(fra.n / nAll)} of new customers start with fragrance, and only ${P0(fra.r)} of them buy again within six months. Skincare starters return at ${P0(soin.r)}, and those whose first visit includes a spa treatment at ${P0(I.gate_axe[0].r)}. Skincare runs out; a bottle of perfume lasts a year.`,
     `By brand, first purchases of ${brandName(br[0].k)}, ${brandName(br[1].k)} and ${brandName(br[2].k)} bring customers back at ${P0(br[2].r)}–${P0(br[0].r)}; gift-led fragrance houses such as ${brandName(br[br.length - 1].k)} and ${brandName(br[br.length - 2].k)} sit near ${P0(br[br.length - 1].r)}.`],
    null,
    'Give every fragrance-first customer a reason to try skincare: a personalised sample at the till and a skin diagnosis invitation in the day-10 message. Brief brand partners with these return rates: they are a lever in co-op funding talks.',
    ['Till 2026', 'Product catalogue'], 'Main category or brand = largest share of the first ticket. Brands with 5,000+ starters shown.',
    h('div', {}, h('h4', {}, 'Back within 180 days, by first category'), hb(ax, P0, (r) => r.k === 'Fragrance'), h('h4', {}, 'By first brand: top 5 and bottom 5'), hb(brRows, P0, (r) => r.v < .3))));

  // 6 spa
  L.append(insBlock(6, 'spa', `Spa clients spend ${(inst.avg / noinst.avg).toFixed(1)}× more, yet only ${P1(inst.n / (inst.n + noinst.n))} of store customers use the institute`,
    [`${nS(inst.n)} card holders had a treatment in 2026. They spent ${eur(inst.avg)} each across ${inst.visits.toFixed(1)} visits, against ${eur(noinst.avg)} and ${noinst.visits.toFixed(1)} for other store customers. New customers whose first ticket included a treatment came back at ${P0(fi.r)} within six months, the best of any starting point.`,
     `The institute is a retention engine that is barely used: a treatment books the next visit by design.`],
    [kpi('Spa clients spend', eur(inst.avg), `${inst.visits.toFixed(1)} visits a year`, 'act'), kpi('Other store customers', eur(noinst.avg), `${noinst.visits.toFixed(1)} visits`), kpi('New, first visit with a treatment', P0(fi.r), 'back within 180 days')],
    'Offer a 15-minute treatment (or a voucher for one) to skincare buyers and to one-visit Christmas shoppers in stores with an institute. Track the treatment-to-retail conversion per store.',
    ['Till 2026', 'Product catalogue'], 'Spa = Diffusion “Prestations institut”. Spa clients are already more engaged, so part of the gap is selection.', null));

  // 7 quiet VIPs
  const r7 = [{ k: 'VIP & Diamond emails', v: rpk(cg['VIP & Diamond emails']) }, { k: 'SMS', v: rpk(cg.SMS) }, { k: 'Store-offer emails', v: rpk(cg['Store-offer emails']) }, { k: 'Mass emails', v: rpk(cg['Mass emails']) }].map((r) => ({ ...r, tip: '' }));
  L.append(insBlock(7, 'vip', `${n0(qv.q + qd.q)} VIP and Diamond members have gone quiet, worth ${eurM(qv.net + qd.net)} this year`,
    [`Cross the loyalty tiers with the tills: ${n0(qd.q)} Diamond and ${n0(qv.q)} VIP members bought in 2026 but not since ${fdate(w.quiet_since)}, and none of them has shopped this December up to the 20th. They spent ${eur(qd.avg)} (Diamond) and ${eur(qv.avg)} (VIP) on average before going silent, about ${Math.round((qd.days + qv.days) / 2 / 30)} months ago. Another ${n0(qd.never + qv.never)} top-tier members have not bought at all in 2026.`,
     `Insider shows what works for them: emails written for VIP and Diamond members earned ${eur(rpk(cg['VIP & Diamond emails']))} per 1,000 delivered in 2026, ${(rpk(cg['VIP & Diamond emails']) / rpk(cg['Mass emails'])).toFixed(1)}× a mass email, with fewer unsubscribes.`],
    [kpi('Diamond, quiet', n0(qd.q), eurS(qd.net) + ' spent in 2026', 'act'), kpi('VIP, quiet', n0(qv.q), eurS(qv.net) + ' spent in 2026', 'act')],
    'A named list per store this week: a call or personal message from the store manager, then a VIP-only email with a private-evening or gift offer. These are the most valuable customers you have who are not shopping.',
    ['Loyalty tiers', 'Till 2026', 'Power BI daily extracts', 'Insider'], 'Tier from the Insider profile export of 16 Dec 2026. Revenue per email is Insider-attributed (see finding 9).',
    h('div', {}, h('h4', {}, 'Revenue per 1,000 delivered, 2026 (Insider)'), hb(r7, (v) => eur(v), (r) => r.k.startsWith('VIP')))));

  // 8 stores
  const sr = I.store_rows, top5 = sr.slice(0, 5), bot5 = sr.slice(-5).reverse();
  const f8 = fig();
  L.append(insBlock(8, 'stores', `Some stores keep their Christmas customers, others lose them: a ${Math.round((I.store.p90 - I.store.p10) * 100)}-point gap after allowing for mix`,
    [`For every store we took the customers whose main Christmas 2025 store it was and checked who bought again in 2026, then compared with what that store’s mix of one-, two- and three-visit customers would predict. The best stores beat expectation by up to ${Math.round(I.store.max * 100)} points; the weakest fall ${Math.round(-I.store.min * 100)} points short. The middle 80% spans −${Math.round(-I.store.p10 * 100)} to +${Math.round(I.store.p90 * 100)} points.`,
     `If the ${I.store_gap.stores} stores in the bottom quarter only reached the median, ${nS(I.store_gap.cust)} more customers would have come back. Best: ${top5.map((r) => r.st).join(', ')}. Weakest: ${bot5.map((r) => r.st).join(', ')}.`],
    null,
    'Use the top stores as the playbook (what do their teams do after a sale?) and give the bottom quarter a weekly follow-up list of their own one-visit customers. Make “customers back” a store KPI next to sales.',
    ['Till Q4 2025', 'Till 2026', 'Store network'], 'Stores with 500+ Christmas customers (376). Expected rate uses visit mix only; local competition and footfall are not modelled.',
    h('figure', { class: 'chart' }, h('figcaption', {}, h('b', {}, 'Number of stores by return rate vs expected, in points'), h('span', { class: 'key' }, h('span', {}, h('i', { class: 'k-hot' }), 'About the bottom quarter'))), f8)));
  columns(f8, (() => { const m = Object.fromEntries(I.store_hist.map((r) => [r.b, r.n])), b0 = I.store_hist[0].b, b1 = I.store_hist[I.store_hist.length - 1].b, o = []; for (let b = b0; b <= b1; b += 2.5) o.push({ b, n: m[b] || 0 }); return o; })().map((r) => ({ v: r.n, x: r.b % 10 === 0 ? (r.b > 0 ? '+' : r.b < 0 ? '−' : '') + Math.abs(r.b) : '', hot: r.b < I.store.p25 * 100, tip: `${r.n} stores at ${r.b >= 0 ? '+' : ''}${r.b} to ${r.b >= -2.5 ? '+' : ''}${r.b + 2.5} points against expected` })), { fmt: Math.round, allx: true, label: 'Stores by retention versus expected' });

  // 9 CRM
  const em = I.email_monthly.filter((r) => r.m < '2026-11');
  const r9 = em.map((r) => ({ k: new Date(r.m + '-15').toLocaleDateString('en-GB', { month: 'short' }) + ` · ${(r.dlv / 1e6).toFixed(0)}M sent`, v: r.rev / r.dlv * 1000 }));
  const jan = em[0], sep = em.find((r) => r.m === '2026-09');
  L.append(insBlock(9, 'crm', `Fewer emails made each one earn more, but Insider credits itself with ${(I.attr.ins / I.attr.ga).toFixed(1)}× what GA4 sees`,
    [`Email volume fell from ${(jan.dlv / 1e6).toFixed(0)}M delivered in January to ${(sep.dlv / 1e6).toFixed(0)}M in September, and revenue per 1,000 delivered rose from ${eur(jan.rev / jan.dlv * 1000)} to ${eur(sep.rev / sep.dlv * 1000)}. SMS earns ${eur(rpk(cg.SMS))} per 1,000, ${(rpk(cg.SMS) / rpk(cg['Mass emails'])).toFixed(1)}× a mass email. Email still cost ${nS(I.crm_2026.unsub)} unsubscribes this year.`,
     `On the ${I.attr.n} campaigns we could match, Insider attributes ${eurM(I.attr.ins)} and GA4 last-click ${eurM(I.attr.ga)}. They use different rules (Insider credits tracked purchases, in store too, inside its attribution window after a send; GA4 only the last online click), so neither measures what the message caused. The ${eurM(I.crm_2026.rev)} CRM figure in reports is an attribution claim, not incremental revenue.`],
    null,
    'Keep targeting tight (segment by finding 1, 2 and 7 rather than full-base blasts) and put a 10% holdout on every recurring journey, so CRM is judged on incremental sales from the till, not on Insider attribution.',
    ['Insider', 'GA4'], 'Email months with 5,000+ delivered per campaign. Nov–Dec excluded from the trend because peak season inflates revenue per send.',
    h('div', {}, h('h4', {}, 'Email revenue per 1,000 delivered, 2026 (Insider)'), hb(r9, (v) => eur(v), (r) => r.v > 70))));

  // 10 paid ads
  const A = await ads(), ad = A && readout(A), al = A ? A.launches.filter((l) => l.till) : [];
  if (al.length) {
    const sp = al.reduce((a, l) => a + l.spend_in_tills, 0), ex = al.reduce((a, l) => a + l.till.extra, 0);
    L.append(insBlock(10, 'ads', `${P0(ad.launchShare)} of the Meta budget went to brand launches that did not pay back at the tills`,
      [`We compared the ${al.length} launches pushed on Facebook and Instagram with what the same products sold in the weeks before. For ${eurS(sp)} of ads in the days we have tills for, sales came out ${ex > 0 ? eurS(ex) + ' above' : eurS(-ex) + ' below'} what was expected.`,
       `Over all ads, Meta credits itself with €${ad.meta.toFixed(1)} per €1 and GA4 last click sees €${ad.ga.toFixed(2)}.` + (A.blind.days.length ? ` Meta’s purchase tracking was also down for ${A.blind.days.length} days before Black Friday.` : '')],
      null, 'Give each launch a till target before it starts, and put an alarm on the purchase signal. The Meta Ads page has the detail.', ['Meta Ads', 'GA4', 'Till 2026'], 'Launch ads may also build awareness that does not show within weeks.',
      h('div', {}, h('h4', {}, 'GA4 last-click sales per €1 of ads'), hb([{ k: 'Promotions', v: ad.promo.rev / ad.promo.spend }, { k: 'Brand launches', v: ad.launch.rev / ad.launch.spend }], (v) => '€' + v.toFixed(2), (r) => r.k !== 'Promotions'), h('p', {}, h('a', { href: '#ads' }, 'Open Meta Ads')))));
  }

  // 11 data gaps
  L.append(insBlock(al.length ? 11 : 10, 'gaps', `${nS(I.reach.n)} active customers can’t be reached, and ${n0(I.underrec.n)} big spenders aren’t recognised`,
    [`${n0(I.reach.n)} cards that bought in 2026 (${eurM(I.reach.net)}) appear in neither the customer file nor the Insider profile export, so no campaign can reach them. ${n0(I.underrec.n)} members still at Privilege tier spent €800 or more this year (${eurM(I.underrec.net)}), more than the median VIP (${eur(I.underrec.vip_med)}).`,
     `Insider’s preferred store matches the store a customer actually used most in 2026 for only ${P0(I.pstore[1])} of ${nS(I.pstore[0])} customers, because it was frozen in March. Store lists built on it send a third of customers to the wrong team.`],
    [kpi('Not reachable', nS(I.reach.n), eurS(I.reach.net) + ' in 2026', 'act'), kpi('Under-recognised', n0(I.underrec.n), '€800+ but Privilege tier'), kpi('Preferred store right', P0(I.pstore[1]))],
    'Fix this before the next season: daily card sync from the tills to Insider, a tier upgrade run on rolling 12-month spend, and preferred store recomputed monthly from tickets (the engine already does this for its store lists).',
    ['Till 2026', 'Customer file', 'Insider profile export', 'Loyalty tiers'], `Staff and professional cards (${n0(I.staff)} cards with 45 or more tickets in 2026) are excluded throughout.`, null));

  $('#in-method').replaceChildren(...[
    ['Tills', `Back-office extracts from ${fdateY(w.season_from)} to 6 Nov 2026, daily extracts for December 2025 and from 7 Nov 2026 to ${fdateY(I.as_of)}. Full-year findings stop at ${fdateY(w.year_to)}. The files for 6 October to 30 November 2025 and January to mid-March 2026 hold only tickets with a promotion (they miss about one ticket in seven, mostly small ones).`],
    ['Sales measure', 'Net TTC after discounts and returns, gift cards excluded. Card tickets only for customer analyses; staff and professional cards (45+ tickets) removed.'],
    ['Customers', `Card number joins the tills to the customer file (RFM, preferred store, 7 Dec), the Insider profile export with loyalty tier (16 Dec) and the all-cards export (17 Dec). Cards are processed inside the warehouse; only aggregates leave it.`],
    ['CRM and web', 'Insider panel exports (email comparison, SMS and WhatsApp analytics, to 14 Dec) and GA4 through Supermetrics (1 Nov–18 Dec vs same weekdays 2025).'],
    ['Value at stake', 'Each line uses one explicit assumption shown next to it. Figures are annualised net sales, not margin, and are not additive with certainty: some customers appear in more than one play.'],
    ['Rebuild', 'One command, bi refresh, loads new files, reruns the engine and rewrites every figure here.'],
  ].map(([a, b]) => h('p', {}, h('b', {}, a + '. '), b)));
  weekStrip();
}
/** Season totals from the website page's own data, so both pages show the same figures. */
async function online() {
  const W = await web(); if (!W) return {};
  const sum = (k) => W.daily.reduce((a, r) => a + (r[k] || 0), 0);
  return { rev: sum('rev'), rev_ly: sum('rev_ly'), s: sum('s'), s_ly: sum('s_ly') };
}
/** One line on the latest week, linking to the briefing. */
async function weekStrip() {
  const S = await sales(), i = S.last, c = S.ly(i) ?? S.pw(i), [T, R] = S.pair(i, c), el = $('#in-week');
  el.replaceChildren(h('b', {}, `Week of ${fdate(S.weeks[i].d0)}`), h('span', {}, `${eurS(T.net)} net sales`), R && h('span', {}, chg(pct(T.net, R.net)), S.ly(i) != null ? ' on last year' : ' on the week before'), h('em', {}, 'Read this week')); el.hidden = false;
}
