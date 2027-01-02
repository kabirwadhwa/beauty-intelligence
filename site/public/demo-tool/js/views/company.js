/* Control room: the whole business on one working page. Sources, what the tool knows, the assistant, twelve departments, the weekly loop,
   the decisions waiting for a person and what interrupts the week. Every figure is read from the same files as the other pages. */
import { $, h, svgEl, J, eur, eurS, eurD, n0, nS, nf, pct, pctS, chg, share, range, fdate, fdateY, addD, daysBetween, today, now, brandName, RIVAL, ACTION, cap, whenReady, ASK, BRAND } from '../core.js';
import { sales, audienceCube, overview, products, web, ads, media } from '../data.js';
import { openSales } from './sales.js';
import { sendAsk } from './ask.js';
import { REPORTS } from '../ask/reports.js';

const ICON = { till: 'M4 11h16v9H4zM7 11V4h8v7M9 7h4M8 15h2M12 15h4', card: 'M3 6h18v12H3zM3 10h18M7 15h4', mail: 'M3 6h18v12H3zM3 7l9 7 9-7', chart: 'M4 20V10M10 20V4M16 20v-7M21 20H3', ad: 'M4 10v4h4l8 5V5l-8 5zM19 9v6', tag: 'M4 4h8l8 8-8 8-8-8zM8 8h.01', folder: 'M3 6h7l2 3h9v10H3z', box: 'M4 8l8-4 8 4v9l-8 4-8-4zM4 8l8 4 8-4M12 12v9', cal: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5', people: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3 20c0-4 2.5-6 6-6s6 2 6 6M16 5a3 3 0 0 1 0 6M17 14c2.500.5 4 2.500 4 6', store: 'M4 10v10h16V10M3 10l2-6h14l2 6zM10 20v-6h4v6', cart: 'M3 4h3l2 11h10l2-8H7M9 20h.01M17 20h.01', bottle: 'M10 3h4v4h-4zM7 11c0-2 1-4 3-4h4c2 0 3 2 3 4v10H7zM7 14h10', hand: 'M12 21c-5-3-8-6-8-10a4 4 0 0 1 8-2 4 4 0 0 1 8 2c0 4-3 7-8 10z', euro: 'M18 6a7 7 0 1 0 0 12M4 10h9M4 14h9', back: 'M9 5L4 10l5 5M4 10h10a6 6 0 0 1 0 12h-3', id: 'M4 5h16v14H4zM9 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM6 16c0-2 1-3 3-3s3 1 3 3M15 9h3M15 13h3' };
const icon = (k) => { const s = svgEl('svg', { viewBox: '0 0 24 24', class: 'ic', 'aria-hidden': 'true' }); s.append(svgEl('path', { d: ICON[k] })); return s; };
const STATE = { live: 'Works today', part: 'Partly', none: 'Needs data' };
const pill = (s) => h('span', { class: 'st ' + s }, STATE[s]);
const report = (n) => REPORTS.find((r) => r.name === n).ask;

let box, X, started = false, kept = [], tab = 'todo', sheet, sub, ro, showAll = false;

/* ---- what is happening: one object with every figure used below ---- */
async function facts() {
  const [S, cube, ov, P, W, A, M, C] = await Promise.all([sales(), audienceCube(), overview(), products(), web(), ads(), media(), J('company')]);
  const i = S.last, c = S.ly(i) ?? S.pw(i), [T, R] = S.pair(i, c), wk = S.weeks[i], vs = S.ly(i) != null ? 'last year' : 'the week before';
  const stores = R ? S.table('store', i, c) : [], both = stores.filter((r) => r.net > 1000 && r.ref > 1000), sum = (a, k) => a.reduce((x, r) => x + (r[k] || 0), 0);
  const lfl = pct(sum(both, 'net'), sum(both, 'ref')), weak = [...both].sort((a, b) => (a.net - a.ref) - (b.net - b.ref)).slice(0, 5), hard = both.filter((r) => r.net < r.ref * .6);
  const brands = R ? S.table('brand', i, c).filter((r) => r.k !== 'OTHER BRANDS').sort((a, b) => (a.net - a.ref) - (b.net - b.ref)) : [];
  const G = {}; for (const r of cube) if (r.r && r.t) { const o = G[r.a] ||= { n: 0, e: 0, n1: 0, e1: 0 }; o.n += r.n; o.e += r.e; if (r.q === 1) { o.n1 += r.n; o.e1 += r.e; } }
  const xmasOver = today() > wk.d1.slice(0, 4) + '-12-24', _ = xmasOver && delete G.christmas_comeback, best = Object.entries(G).sort((a, b) => b[1].e1 - a[1].e1)[0];
  const dear = P.list.filter((r) => r.s0 && r.n0 && r.p > Math.max(r.s0, r.n0) * 1.02).sort((a, b) => b.net - a.net), seen = Object.values(P.seen).flatMap((s) => Object.values(s).map((x) => x[2])).filter((d) => /^\d{4}-/.test(d)).sort().at(-1);
  const crmTo = M.crm.reduce((a, r) => r.d > a ? r.d : a, ''), n = C.weeks.at(-1), l = C.last_year_complete ? C.last_year : null, at = S.weeks.find((w) => w.d1 === C.end), wl = at ? at.w.slice(5).replace('W0', 'W') : fdate(C.end);
  const ad7 = A ? A.daily.filter((r) => r.spend > 0).slice(-7) : [], w7 = W ? W.daily.slice(-7) : [], cv = (a, s) => sum(w7, s) ? sum(w7, a) / sum(w7, s) : null;
  let sun = addD(today(), -1); while (new Date(sun + 'T12:00:00Z').getUTCDay()) sun = addD(sun, -1);   // last full week that should be loaded
  const chn = W ? W.channels.filter((r) => r.rev_ly != null && !/^(direct|unassigned|\(other\))$/i.test(r.ch.trim())).sort((a, b) => (a.rev - a.rev_ly) - (b.rev - b.rev_ly))[0] : null;
  return { S, i, c, T, R, wk, vs, WL: S.label(i), both, lfl, weak, hard, brands, G, best, ov, dear, dearNet: sum(dear, 'net'), seen, crmTo, C, n, l, wl, A, ad7, adSpend: sum(ad7, 'spend'), adMeta: sum(ad7, 'val'), adGa: sum(ad7, 'ga_rev'), W, w7, cv: cv('tx', 's'), cvl: cv('tx_ly', 's_ly'), chn, sun, late: Math.round(daysBetween(wk.d1, sun) / 7), P, sum,
    ref: c == null ? '' : range(S.weeks[c].d0, S.weeks[c].d1), depth: (w) => w.disc / w.gross, back: (w) => w.ret / (w.net + w.ret), margin: 1 - n.cost / n.ht, spa12: C.weeks.map((w) => w.spa), own12: C.weeks.map((w) => w.own), wk12: (f) => S.weeks.slice(-12).map((_, k) => f(S.total(S.last - Math.min(12, S.weeks.length) + 1 + k))) };
}

/* ---- the twelve departments ----
   steps: [name, state, how]. state: live = the tool does it, you = a person decides, part = partly, none = not built.
   moves: what can be done from here. The first one with `desk` waits in "To decide". */
function departments(x) {
  const { T, R, S, i, c, vs, WL, wl, n, l, C } = x, on = (a, b) => R && b ? [chg(pct(a, b)), ` on ${vs}`] : null, ly = (a, b) => b ? [chg(pct(a, b)), ' on last year'] : null, W = `${WL} ${S.year(i)}`, wC = `${wl} ${C.end.slice(0, 4)}`;
  const go = (v) => ({ go: v }), ask = (q) => ({ ask: q }), [bk, b] = x.best, down = x.brands[0], up = [...x.brands].reverse().find((r) => r.ref > r.net * .1), sup = [...C.suppliers].filter((r) => r.ly > 5e4).sort((a, z) => a.net / a.ly - z.net / z.ly)[0], weakSum = x.weak.reduce((a, r) => a + r.net - r.ref, 0), OPT = 'Remove opt-outs in Insider before sending.', sets = C.xmas, codes = x.weak.map((r) => r.k).join(', ');
  const all = Object.values(x.G).reduce((a, g) => ({ n: a.n + g.n, e: a.e + g.e }), { n: 0, e: 0 });
  return [
    { id: 'crm', name: 'Customers', icon: 'card', state: 'live', page: 'customers', fig: nS(all.n), sub: 'customers with a reason to hear from us', sig: `${share(C.card)} of ${wl} tickets carry a card, ${share(C.card_ly)} last year.`,
      now: [['To contact', nS(all.n), 'with an Insider profile'], ['To bring back', nS(x.G.second_visit?.n), 'one visit so far'], ['Tickets with a card', share(C.card, 1), `${wl}, last year ${share(C.card_ly, 1)}`]],
      steps: [['Spot', 'live', 'Four reasons to contact, from every purchase.'], ['Rank', 'live', 'Best first; one in ten held back to measure.'], ['Decide', 'you', 'You choose the list and remove opt-outs.'], ['Send', 'part', `${BRAND} makes the file, someone loads it in Insider.`], ['Check', 'part', `${BRAND} can compare with the held-back group once later tills are in.`]],
      moves: [{ id: 'list-' + bk, desk: 1, t: { replenish: 'Contact customers whose product is running out', second_visit: 'Bring first-time customers back', win_back: 'Win back customers who stopped buying', christmas_comeback: 'Contact last Christmas’s customers' }[bk], s: `${nf.format(b.n1)} customers, the most likely to buy. ${OPT}`, v: eurS(b.e1) + ' likely spend, contacted or not', b: 'Build the list', run: ask(`Build the contact list "${ACTION[bk][0]}, top 10%" as an Excel. About ${n0(b.n1)} customers are expected. The list is of ${fdateY(x.ov.as_of)}: leave out anyone who has bought since, if later tills are loaded. One sheet for Insider (CRM id, customer id, reason, suggested product) and one for the stores (store, card number, segment, last purchase, reason, suggested product), best first. The column brand is the customer's favourite brand, not the brand of the suggested product: name it "favourite brand" or leave it out. Say once that marketing consent is not in our data and must be checked in Insider. Give me the total first.`), days: 30 },
        { t: 'New customers and second visits', s: 'How many came back, by month.', b: `${ASK}`, run: ask(`New customers of ${S.year(i)}: how many each month since March, stores and e-shop, and how many came back for a second purchase within 90 days? One chart, one table, and what to do about it.`) }, { t: 'Choose another group', s: 'By reason, segment, store or e-shop, brand.', b: 'Open lists', run: go('customers-lists') }, { t: 'See how customers behave', s: 'Findings with their value.', b: 'Open', run: go('customers') }],
      need: [['Consent by channel', 'An Insider export with opt-ins, so a list never holds someone who said no.'], ['Insider connection', 'To send without loading a file by hand.'], ['Card creation date', 'To count real new members.']] },
    { id: 'stores', name: 'Stores', icon: 'store', state: 'live', page: 'sales', fig: eurS(T.store), delta: on(T.store, R?.store), sub: `net sales, ${WL}`, sig: `Like for like ${pctS(x.lfl)}, ${n0(x.both.length)} stores.`, spark: x.wk12((t) => t.store),
      now: [['Net sales', eurS(T.store), on(T.store, R?.store)], ['Like for like', pctS(x.lfl), `${n0(x.both.length)} stores open both years`], ['Down more than 40%', n0(x.hard.length), 'stores']],
      list: { title: `Stores losing the most in ${WL}`, rows: x.weak.map((r) => ['Store ' + r.k, `${eurS(r.net)} against ${eurS(r.ref)}`, eurD(r.net - r.ref), () => openSales({ tab: 'store', key: r.k, week: i })]) },
      steps: [['Read', 'live', 'Every store against last year.'], ['Explain', 'live', `${BRAND} splits visits, basket, offers.`], ['Decide', 'you', 'You pick the stores to act on.'], ['Brief', 'part', `${BRAND} makes the sheet, you send it to the store.`], ['Follow', 'none', 'Stores have no access to the tool.']],
      moves: [{ id: 'stores-weak', desk: 1, t: 'Find out why five stores fell most', s: `Stores ${codes}.`, v: eurD(weakSum) + ` in ${WL}`, b: 'Ask why', run: ask(`Stores ${codes} lost the most in ${W} against ${vs}. For each: days open, visits, basket, discount, categories, and whether one or two very large tickets explain it. One table, one chart, and one action per store.`) },
        { t: 'Give each weak store its customers to call', s: 'One tab per store, best first. Only people who agreed to be contacted.', b: 'Build the sheets', run: ask(`Build an Excel of customers to contact for stores ${codes} one tab per store, best 50 first (leave out last Christmas’s customers), with card number, segment, last purchase, reason and suggested product. Do not show the column brand as the brand of the product, it is the customer's favourite brand. Give me the count per store first.`) }, { t: 'Like-for-like slide', s: 'PowerPoint, the usual format.', b: 'Build it', run: ask(report('Like for like')) }, { t: 'Look at any store', s: 'Week by week.', b: 'Open Sales', run: { sales: { tab: 'store' } } }],
      need: [['Store names and regions', 'So people see a town, not a code.'], ['Door counters', 'To know if fewer people came or fewer bought.'], ['Store targets', 'To compare with the budget.']] },
    { id: 'web', name: 'E-shop', icon: 'cart', state: 'live', page: 'marketing-web', fig: eurS(T.eshop), delta: on(T.eshop, R?.eshop), sub: `net sales, ${WL}`, sig: x.cv ? `${(x.cv * 100).toFixed(2)}% of visits buy, ${(x.cvl * 100).toFixed(2)}% last year.` : '', spark: x.wk12((t) => t.eshop),
      now: [['Net sales', eurS(T.eshop), on(T.eshop, R?.eshop)], ['Conversion', x.cv ? (x.cv * 100).toFixed(2) + '%' : '—', x.W ? `7 days to ${fdate(x.W.as_of)}, last year ${(x.cvl * 100).toFixed(2)}%` : null], ['Visits', x.W ? nS(x.sum(x.w7, 's')) : '—', x.W ? [chg(pct(x.sum(x.w7, 's'), x.sum(x.w7, 's_ly'))), ' on last year'] : null]],
      steps: [['Watch', 'live', 'Google Analytics, every day.'], ['Explain', 'live', 'Traffic, conversion or basket.'], ['Decide', 'you', 'You choose what to fix.'], ['Apply', 'none', 'The site is changed by the web team.'], ['Check', 'live', 'Tills and Google Analytics side by side.']],
      moves: [x.chn && { id: 'web-channel', desk: 1, t: `Win back ${x.chn.ch} visits`, s: `Visits ${pctS(pct(x.chn.s, x.chn.s_ly))} since ${fdate(x.W.window.ty[0])}.`, v: eurD(x.chn.rev - x.chn.rev_ly) + ' of sales', b: 'Ask why', run: ask(`Online sales from ${x.chn.ch} fell against last year. Find out why: landing pages, devices, brands, dates. Finish with three fixes and what each could bring.`) },
        { t: 'Read the website figures', s: 'From Google Analytics.', b: 'Open Website', run: go('marketing-web') }].filter(Boolean),
      need: [['Orders and deliveries', 'An order export, to see delays, cancellations and click and collect.']] },
    { id: 'price', name: 'Offers and prices', icon: 'tag', state: 'live', page: 'market', fig: share(x.depth(n), 1), sub: `average discount, ${wl}`, sig: `${n0(x.dear.length)} products cost more here than at both rivals.`, spark: C.weeks.map(x.depth),
      now: [['Average discount', share(x.depth(n), 1), l ? `last year ${share(x.depth(l), 1)}` : null], ['Dearer than both rivals', n0(x.dear.length), 'products'], ['Their sales', eurS(x.dearNet), 'in 12 months']],
      list: { title: 'Dearer than both, biggest first', rows: x.dear.slice(0, 5).map((r) => [r.n, `${brandName(r.b)} · here ${eur2(r.p)}, ${RIVAL[0]} ${eur2(r.s0)}, ${RIVAL[1]} ${eur2(r.n0)}`, eurS(r.net)]) },
      steps: [['Read', 'part', 'Rival regular prices, read once a week.'], ['Test', 'live', `${BRAND} tests a cut on past sales and margin.`], ['Decide', 'you', 'You sign off every price.'], ['Apply', 'none', 'Done in your price system.'], ['Check', 'live', 'Before and after, in the tills.']],
      moves: [{ id: 'price-dear', desk: 1, t: `Recheck, then decide on ${n0(x.dear.length)} prices above both rivals`, s: 'Which to cut, and what it costs.', v: eurS(x.dearNet) + ' of yearly sales concerned', b: 'Get the proposal', run: ask(`${x.dear.length} products cost more here than at both rivals (more than 2% above the higher of the two regular prices, gaps above 35% left out). For each: our price, theirs, sales and estimated margin over 12 months, and the extra units needed to pay for matching the lower price. Never go below cost. Say which to cut, which to keep, and which rival price to check again first. Excel, plus a five-line summary.`) },
        { t: 'Offer split slide', s: 'PowerPoint, the usual format.', b: 'Build it', run: ask(report('Offer split, stores only')) }, { t: 'All price gaps', s: 'By brand and product.', b: 'Open Market', run: go('market') }],
      need: [['Weekly rival prices', 'Every product and every promotion, each week.'], ['Promotion plan', 'Which offers are coming, and which brand pays.']] },
    { id: 'brand', name: 'Brands', icon: 'bottle', state: 'live', page: 'products', fig: down ? eurD(down.net - down.ref) : '—', sub: down ? `${brandName(down.k)}, the biggest fall in ${WL}` : '', sig: up && up.net > up.ref ? `Best rise: ${brandName(up.k)}, ${eurD(up.net - up.ref)}.` : '',
      now: [down && ['Biggest fall', brandName(down.k), eurD(down.net - down.ref)], up && ['Biggest rise', brandName(up.k), eurD(up.net - up.ref)], ['First supplier', eurS(C.suppliers[0].net), `${supplier(C.suppliers[0].supplier)}, ${share(C.suppliers[0].net / n.net)} of ${wl} sales`]].filter(Boolean),
      list: { title: `Suppliers in ${wl}, without gift cards`, rows: C.suppliers.slice(0, 6).map((r) => [supplier(r.supplier), r.ly && C.last_year_complete ? `${eurS(r.ly)} last year` : '', r.ly && C.last_year_complete ? pctS(pct(r.net, r.ly)) : eurS(r.net)]) },
      steps: [['Rank', 'live', 'Every brand, every week.'], ['Explain', 'live', 'Stores, e-shop, offers, products.'], ['Decide', 'you', 'You choose what to ask the brand.'], ['Meet', 'part', `${BRAND} makes the deck for the meeting.`], ['Order', 'none', 'Orders and terms are not in the tool.']],
      moves: [sup && C.last_year_complete && { id: 'brand-meet', desk: 1, t: `Prepare a meeting with ${supplier(sup.supplier)}`, s: `${pctS(pct(sup.net, sup.ly))} on last year.`, v: eurD(sup.net - sup.ly) + ` in ${wl}`, b: 'Build the deck', run: ask(`Prepare a supplier meeting with ${sup.supplier} as a PowerPoint of 4 slides: ${W} and the three weeks before it against the same weeks last year, stores and e-shop; best and worst products; our discount on their brands; three requests to make, each with its euros. Leave gift cards out.`) },
        { t: 'Customers kept, by supplier', s: 'Excel, the usual format.', b: 'Build it', run: ask(report('Retention by supplier')) }, { t: 'Board slides', s: 'PowerPoint, the usual format.', b: 'Build it', run: ask(report('Board update')) }, { t: 'Find a product', s: 'Price, buyers, rebuy.', b: 'Open Products', run: go('products') }].filter(Boolean),
      need: [['Supplier terms', 'Year-end bonuses and brand funding, to know the real margin.'], ['Launches, testers, samples', 'What is coming, and what it costs.']] },
    { id: 'ads', name: 'Advertising', icon: 'ad', state: 'part', page: 'marketing-ads', fig: x.A ? eurS(x.adSpend) : '—', sub: x.ad7.length ? `spent on Meta, 7 days to ${fdate(x.ad7.at(-1).d)}` : 'Meta Ads', sig: x.A ? `Meta claims ${eurS(x.adMeta)}. Google Analytics sees ${eurS(x.adGa)}.` : '',
      now: x.A ? [['Spent', eurS(x.adSpend), `7 days to ${fdate(x.ad7.at(-1).d)}`], ['Meta claims', eurS(x.adMeta), 'its own count'], ['Google Analytics sees', eurS(x.adGa), 'last click']] : [],
      steps: [['Read', 'live', `${BRAND} reads the Meta account.`], ['Compare', 'live', 'Meta’s claim against Google Analytics and tills.'], ['Decide', 'you', 'You and the agency.'], ['Apply', 'none', 'The tool never changes an ad.'], ['Check', 'part', 'Needs a test where some people see no ads.']],
      moves: [{ id: 'ads-restart', desk: 1, t: 'Check if ads are running, then plan', s: `Our last reading is ${x.A ? fdate(x.A.to) : '—'}.`, v: null, b: 'Get the plan', run: ask('Read the Meta Ads account now, without changing anything: is any campaign running, and are purchases being recorded over the last 7 days? Then propose where to put the next €10,000, using Google Analytics and our tills rather than Meta’s own claim. One table.') },
        { t: 'See every campaign and ad', s: 'Claimed and checked.', b: 'Open Meta Ads', run: go('marketing-ads') }, { t: 'Emails, SMS and WhatsApp', s: `Insider data to ${fdate(x.crmTo)}.`, b: 'Open CRM', run: go('marketing') }],
      need: [['Google Ads export', 'The other half of the online budget.'], ['Consent for advertising', 'Needed before any customer list goes to Meta.']] },
    { id: 'spa', name: 'Institute', icon: 'hand', state: 'part', page: 'customers', fig: eurS(n.spa), delta: ly(n.spa, l?.spa), sub: `treatments, ${wl}`, sig: `${nS(C.spa.away)} clients had no treatment for 90 days.`, spark: x.spa12,
      now: [['Treatments', eurS(n.spa), ly(n.spa, l?.spa)], ['Tickets', n0(n.spa_tickets), `€${(n.spa / n.spa_tickets).toFixed(0)} each`], ['Away for 90 days', nS(C.spa.away), `of ${nS(C.spa.clients)} clients in 12 months`]],
      steps: [['Spot', 'live', 'Clients who stopped coming, from the tills.'], ['Decide', 'you', 'You choose the offer.'], ['Invite', 'part', `${BRAND} makes the list, Insider sends.`], ['Book', 'none', 'Bookings are not connected.'], ['Check', 'live', 'Treatments in the tills.']],
      moves: [{ id: 'spa-back', desk: 1, t: 'Invite institute clients back', s: `${nf.format(C.spa.reach)} can be reached in Insider. ${OPT}`, v: `${nf.format(C.spa.away)} without a treatment for 90 days`, b: 'Build the list', run: ask(`Build an Excel of institute clients who had a treatment in the 12 months to ${fdateY(C.end)} but none in the last 90 days. About ${n0(C.spa.away)} are expected, ${n0(C.spa.reach)} of them with a CRM id: give both counts. Columns: CRM id, customer id, card number, store of the last treatment, last treatment, date, spend over 12 months. Best first, one row per person, total first. Say once that consent is not in our data.`), days: 30 },
        { t: 'Which treatments sell products too', s: 'What clients buy the same day.', b: `${ASK}`, run: ask('Institute clients: which treatments go with a product purchase on the same ticket or the same day, and which products? Last 12 months, one chart and one table.') }],
      need: [['Booking system', 'Free slots, no-shows, cabins and therapists.']] },
    { id: 'own', name: 'Own brand', icon: 'bottle', state: 'part', page: 'products', fig: eurS(n.own), delta: ly(n.own, l?.own), sub: `own-brand products, ${wl}`, sig: `${share(n.own / n.net, 1)} of sales${l ? `, ${share(l.own / l.net, 1)} last year` : ''}.`, spark: x.own12,
      now: [['Net sales', eurS(n.own), ly(n.own, l?.own)], ['Share of sales', share(n.own / n.net, 1), l ? `last year ${share(l.own / l.net, 1)}` : null]],
      steps: [['Rank', 'live', 'Every line, from the tills.'], ['Decide', 'you', 'Push, keep or stop.'], ['Push', 'part', `${BRAND} finds the customers, Insider sends.`], ['Range', 'none', 'Costs, stock and tests are elsewhere.']],
      moves: [{ id: 'own-lines', desk: 1, t: 'Decide which own-brand lines to push', s: l ? `Sales ${pctS(pct(n.own, l.own))} on last year.` : 'By line and store.', v: l ? eurD(n.own - l.own) + ` in ${wl}` : null, b: 'Get the ranking', run: ask(`Our own brand: rank the lines in ${wC} against the same week last year, with sales, discount, estimated margin and buyers who came back. Say which to push, keep or stop. One table, one chart.`) }],
      need: [['Own-brand stock and cost', 'To know what is left to sell and at what margin.']] },
    { id: 'stock', name: 'Stock', icon: 'box', state: 'part', page: 'products', fig: eurS(sets.ty.net), delta: ly(sets.ty.net, sets.ly.net), sub: `Christmas sets sold, ${wl}`, sig: C.stopped.length ? `${C.stopped.length} products suddenly stopped selling.` : 'No everyday product suddenly stopped selling.',
      now: [['Christmas sets', eurS(sets.ty.net), ly(sets.ty.net, sets.ly.net)], ['Sudden stops', n0(C.stopped.length), 'everyday products, in stores'], ['Stock file', 'None', 'so only the tills can tell']],
      list: { title: 'Sales stopped: is it on the shelf?', rows: C.stopped.map((r) => [r.name, `${brandName(r.brand)} · ${r.st} stores, ${r.st4} the week before`, `${n0(r.u)} from ${n0(r.u4)}`]) },
      steps: [['Spot', 'part', 'A product that suddenly stops selling.'], ['Verify', 'none', 'Needs the stock file.'], ['Decide', 'you', 'Order, move or mark down.'], ['Swap', 'part', `${BRAND} proposes another product.`], ['Order', 'none', 'Stays in your stock system.']],
      moves: [{ id: 'stock-sets', desk: 1, t: 'Plan the end of the Christmas sets', s: 'What to mark down first in January.', v: eurS(sets.ty.net) + ` sold in ${wl}`, b: 'Get the plan', run: ask(`Christmas gift sets of this year: weekly sales since November, stores and e-shop, by brand, and how fast each one is slowing down. How did last year's sets sell in January, and at what discount? Rank which to mark down first and which to keep at full price. We have no stock file: say what must be counted first. One chart, one table.`) },
        C.stopped.length && { t: `Find replacements for ${C.stopped.length} products`, s: 'That suddenly stopped selling.', b: `${ASK}`, run: ask(`These products suddenly stopped selling in stores in ${wC}, maybe out of stock: ${C.stopped.map((r) => `${r.name} (ref. ${r.ref})`).join('; ')}. For each: weekly units over 8 weeks and the best product to offer instead (same category, close price). One table.`) }].filter(Boolean),
      need: [['Daily stock by store', 'One file from the stock system. It turns guesses into alerts, and stops us promoting what is not there.']] },
    { id: 'margin', name: 'Margin', icon: 'euro', state: 'part', page: 'sales', fig: share(x.margin, 1), sub: `estimated margin, ${wl}`, sig: `About ${eurS(n.ht - n.cost)}, before supplier bonuses.`, spark: C.weeks.map((w) => 1 - w.cost / w.ht),
      now: [['Estimated margin', share(x.margin, 1), 'of sales without VAT'], ['In euros', eurS(n.ht - n.cost), wl], ['Before', 'supplier bonuses', 'not in our files']],
      steps: [['Read', 'part', 'Latest purchase price, no bonuses.'], ['Compare', 'live', 'By offer, brand, category.'], ['Decide', 'you', 'Which offers to stop.'], ['Budget', 'none', 'No budget file.']],
      moves: [{ id: 'margin-offers', desk: 1, t: 'Find the offers that cost too much', s: 'Discount given against margin left.', v: eurS(n.disc) + ` of discount in ${wl}`, b: 'Get the ranking', run: ask(`Which offers cost us the most margin in ${wC}? For the 15 offers with the most discount: tickets, sales, discount given, estimated margin left (before supplier bonuses), share of customers who had bought in the last 60 days anyway. Say which to stop or raise the threshold on. One table, one chart.`) }],
      need: [['Supplier bonuses', 'Often a large part of the real margin.'], ['Budget', 'To compare each week with the plan.']] },
    { id: 'service', name: 'Returns and service', icon: 'back', state: 'part', page: 'sales', fig: share(x.back(n), 1), sub: `of sales returned, ${wl}`, sig: `${eurS(n.ret)}${l ? `, ${share(x.back(l), 1)} last year` : ''}.`, spark: C.weeks.map(x.back),
      now: [['Returned', eurS(n.ret), wl], ['Share of sales', share(x.back(n), 1), l ? `last year ${share(x.back(l), 1)}` : null], ['Complaints', 'None', 'not connected']],
      steps: [['Watch', 'live', 'Returns in the tills.'], ['Explain', 'part', 'What and where, never why.'], ['Decide', 'you', 'Fix the product or the page.'], ['Answer', 'none', 'Customer messages are elsewhere.']],
      moves: [{ t: 'See what comes back', s: 'Products, stores and e-shop.', b: `${ASK}`, run: ask(`What was returned in ${wC}? Products, brands, stores and e-shop with the highest return rate (at least 50 units sold), against the four weeks before. One table and what to check first.`) }],
      need: [['Customer service tickets', 'Complaints, late deliveries, skin reactions.'], ['Reviews', 'What people say about products and stores.']] },
    { id: 'team', name: 'Teams', icon: 'people', state: 'none', page: null, fig: '—', sub: 'nothing connected yet', sig: 'No seller, rota or training data.', now: [],
      steps: [['Plan', 'none', 'Rota against busy hours.'], ['Coach', 'none', 'Sales by adviser.'], ['Decide', 'you', 'Store managers.'], ['Train', 'none', 'Training by brand.']],
      moves: [{ t: 'See the busiest hours', s: 'A first step for the rota, from the tills.', b: `${ASK}`, run: ask(`When are stores busiest? Tickets by weekday and hour over the last four full weeks loaded, all stores, then the ten largest. One heat map and what it means for the rota.`) }],
      need: [['Seller code on tickets', 'Add it to the till export: sales, basket and cards signed up by adviser.'], ['Rota and training file', 'To match people with busy hours.']] },
  ];
}
const eur2 = (v) => '€' + (v % 1 ? v.toFixed(2) : v);
const supplier = (s) => s;

/* where the data comes from. Dashed ones are missing. */
const sources = (x) => [
  ['Tills', 'till', x.late > 0 ? 'late' : 'on', fdate(x.wk.d1), 'Every ticket line, stores and e-shop.', `Weekly till export, dropped in ${ASK}`, 'ask'], ['Loyalty cards', 'card', 'on', '20 Dec', 'Segment, tier and preferred store.', 'Insider export, loaded by hand', 'customers'], ['Insider', 'mail', 'on', fdate(x.crmTo), 'Email, SMS and WhatsApp results.', 'Insider export, loaded by hand', 'marketing'],
  ['Google Analytics', 'chart', 'on', x.W ? fdate(x.W.as_of) : '—', 'Visits, orders and channels.', 'Google Analytics connection', 'marketing-web'], ['Meta Ads', 'ad', 'on', x.A ? fdate(x.A.to) : '—', 'Spend and results, read only.', `Snapshot for the page, live in ${ASK}`, 'marketing-ads'], ['Rival prices', 'tag', daysBetween(x.seen, today()) > 14 ? 'late' : 'on', fdate(x.seen), 'Regular prices of both rivals.', 'Read from their websites', 'market'],
  ['Stock', 'box', 'off', null, 'Would show what is out, where, and what to offer instead.', 'One daily file from the stock system'], ['Bookings', 'cal', 'off', null, 'Would fill empty institute slots.', 'An export from the booking system'], ['Google Ads', 'ad', 'off', null, 'Would complete the picture of the online budget.', 'The daily export'], ['Teams', 'id', 'off', null, 'Would show sales by adviser and rota against busy hours.', 'Seller code in the till export, rota file']];

/* what interrupts a normal week. Level: bad, warn, ok. */
const alerts = (x) => [
  x.late > 0 ? ['bad', `${x.late === 1 ? 'One week' : n0(x.late) + ' weeks'} of tills missing`, `Loaded to ${fdate(x.wk.d1)}.`, () => { location.hash = '#ask'; }] : ['ok', 'Tills are up to date', `To ${fdate(x.wk.d1)}.`, () => { location.hash = '#data'; }],
  x.C.stopped.length ? ['bad', `${x.C.stopped.length} products stopped selling`, 'Maybe out of stock.', 'stock'] : null,
  x.hard.length ? ['bad', `${x.hard.length} ${x.hard.length === 1 ? 'store' : 'stores'} down more than 40%`, x.WL, 'stores'] : ['ok', 'No store down more than 40%', x.WL, 'stores'],
  [x.dear.length ? 'warn' : 'ok', `${x.dear.length} products dearer than both rivals`, 'On regular prices.', 'price'],
  x.cv ? [x.cv < x.cvl * .95 ? 'warn' : 'ok', x.cv < x.cvl * .95 ? 'The site converts less' : x.cv > x.cvl * 1.05 ? 'The site converts better' : 'The site converts as last year', `${(x.cv * 100).toFixed(2)}% against ${(x.cvl * 100).toFixed(2)}%.`, 'web'] : null,
  x.chn && x.chn.s < x.chn.s_ly * .85 ? ['bad', `${x.chn.ch} visits down ${Math.abs(pct(x.chn.s, x.chn.s_ly)).toFixed(0)}%`, `Since ${fdate(x.W.window.ty[0])}.`, 'web'] : null,
  x.l ? [x.n.spa > x.l.spa ? 'ok' : 'warn', `Institute ${x.n.spa > x.l.spa ? 'up' : 'down'} ${Math.abs(pct(x.n.spa, x.l.spa)).toFixed(0)}%`, 'On the same week last year.', 'spa'] : null].filter(Boolean);

/* ---- doing it ---- */
function run(r) { closeSheet(); if (r.ask) return sendAsk(r.ask); if (r.sales) return openSales(r.sales); location.hash = '#' + r.go; }
const sunday = (d) => { while (new Date(d + 'T12:00:00Z').getUTCDay()) d = addD(d, 1); return d; };
const key = (m) => `${X.wk.w}-${m.id}`.toLowerCase().replace(/[^a-z0-9-]/g, '-');
const find = (k) => kept.find((d) => d.id === k);
async function save(k, data) {
  const doc = { ...(({ id, ...d }) => d)(find(k) || {}), ...data }; kept = [...kept.filter((d) => d.id !== k), { id: k, ...doc }]; desk();
  try { await cap.db.collection('decisions').doc(k).set(doc); note(''); } catch (e) { note('Not saved: ' + (e.message || e.code || e)); }
}
async function start(m, d) {
  const k = m.id && key(m), doc = () => ({ title: m.t, dept: d.name, value: m.v || null, ask: m.run.ask || null, go: m.run.go || null, days: m.days || 7, at: now(), week: X.wk.w });
  if (k) save(k, { ...doc(), status: 'asked' });
  const ok = await run(m.run); if (!k) return;
  if (ok === false) back({ id: k }); else save(k, { status: 'started' });   // counted as started only once the assistant has answered
}
const note = (t) => { const e = $('#co-note'); if (e) e.textContent = t; };

function desk() {
  const el = $('#co-desk'); if (!el || !X) return;
  const todo = ['stores', 'brand', 'crm', 'web', 'stock', 'price', 'spa', 'margin', 'ads', 'own'].map((v) => X.D.find((d) => d.id === v)).flatMap((d) => d.moves.filter((m) => m.desk && !find(key(m))).map((m) => [m, d])), by = (s) => kept.filter((k) => k.status === s).sort((a, b) => (a.at < b.at ? 1 : -1)), run_ = [...by('asked'), ...by('started')], done = [...by('done'), ...by('skipped')];
  const t = (id, l, n) => h('button', { type: 'button', 'aria-pressed': String(tab === id), onclick: () => { tab = id; desk(); } }, `${l} ${n}`);
  const shown = showAll ? todo : todo.slice(0, 3), day = (s) => fdate(s.slice(0, 10));
  const lines = tab === 'todo' ? shown.map(([m, d]) => h('li', {}, h('small', {}, d.name), h('b', {}, m.t), h('span', {}, m.s), m.v ? h('strong', {}, m.v) : null, h('div', {}, h('button', { type: 'button', class: 'btn', onclick: () => start(m, d) }, m.b), h('button', { type: 'button', class: 'del', onclick: () => save(key(m), { title: m.t, dept: d.name, value: m.v || null, ask: m.run.ask || null, go: m.run.go || null, status: 'skipped', at: now(), week: X.wk.w }) }, 'Not now'))))
    : tab === 'run' ? run_.map((k) => { const from = k.at.slice(0, 10), due = sunday(addD(from, k.days || 7)), ready = X.wk.d1 >= due, asked = k.status === 'asked'; return h('li', {}, h('small', {}, `${k.dept} · ${asked ? 'asked' : 'started'} ${day(k.at)}`), h('b', {}, k.title), h('span', {}, asked ? `${BRAND} has not finished its answer.` : ready ? 'Tills are in: the result can be checked.' : `Result: once tills to ${fdate(due)} are in.`), h('div', {}, ready && !asked ? h('button', { type: 'button', class: 'btn', onclick: async () => { const ok = await sendAsk(`On ${fdateY(from)} we started this: "${k.title}" (${k.dept}). Did it work? Compare the tills after that date with the same number of days before and with last year. If it was a contact list, compare the people contacted with similar people who were not; if you cannot tell who was contacted, ask me for the file. Say clearly what can and cannot be proved.`); if (ok !== false) save(k.id, { checked: now() }); } }, 'Check the result') : null, h('button', { type: 'button', class: 'ghost', onclick: () => save(k.id, { status: 'done', done: now() }) }, 'Mark done'), k.ask || k.go ? h('button', { type: 'button', class: 'del', onclick: () => run(k) }, 'Run again') : null)); })
      : done.map((k) => h('li', {}, h('small', {}, `${k.dept} · ${k.status === 'done' ? 'done ' + day(k.done || k.at) : 'skipped ' + day(k.at)}`), h('b', {}, k.title), h('div', {}, h('button', { type: 'button', class: 'del', onclick: () => back(k) }, 'Put back'))));
  el.replaceChildren(h('h2', {}, 'Your decisions'), h('div', { class: 'seg', role: 'group', 'aria-label': 'Decisions' }, t('todo', 'To decide', todo.length), t('run', 'Started', run_.length), t('done', 'Closed', done.length)),
    h('ul', {}, ...(lines.length ? lines : [h('li', { class: 'muted' }, tab === 'todo' ? 'Nothing waiting. New ones come with the next week of tills.' : tab === 'run' ? 'Nothing started yet.' : 'Nothing closed yet.')])),
    tab === 'todo' && todo.length > 3 ? h('button', { type: 'button', class: 'ghost more', onclick: () => { showAll = !showAll; desk(); } }, showAll ? 'Show fewer' : `Show all ${todo.length}`) : '', h('p', { id: 'co-note', class: 'muted', role: 'status' }));
  for (const [id, v] of [['decide', `${todo.length} waiting`], ['build', `${run_.length} started`], ['check', `${kept.filter((k) => k.checked).length} checked`]]) { const e = $('#co-l-' + id); if (e) e.textContent = v; }
  requestAnimationFrame(wires);
}
async function back(k) { kept = kept.filter((d) => d.id !== k.id); desk(); try { await cap.db?.collection('decisions').doc(k.id).delete(); } catch (e) { note('Not saved: ' + (e.message || e)); } }

/* ---- the side sheet ---- */
function closeSheet() { if (sheet?.open) sheet.close(); }
function open(...kids) {
  if (!sheet) { sheet = h('dialog', { class: 'sheet', 'aria-label': 'Details', onclick: (e) => { if (e.target === sheet) sheet.close(); } }); }
  if (sheet.parentNode !== box) box.append(sheet);
  sheet.replaceChildren(h('button', { type: 'button', class: 'ghost sq x', 'aria-label': 'Close', onclick: closeSheet }, '×'), ...kids.filter(Boolean)); if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0;
}
const flow = (steps, long) => h('ol', { class: 'flow5' + (long ? ' long' : '') }, ...steps.map(([n, s, t]) => h('li', { class: 's-' + s }, h('i'), h('b', {}, n), long ? h('span', {}, t) : null)));
function showDept(d) {
  open(h('header', {}, h('span', { class: 'ico' }, icon(d.icon)), h('h2', {}, d.name), pill(d.state)),
    d.now.length ? h('section', {}, h('h3', {}, 'Happening now'), h('dl', { class: 'now' }, ...d.now.map(([a, b, s]) => h('div', {}, h('dt', {}, a), h('dd', {}, b), s ? h('span', {}, s) : null)))) : null,
    d.list?.rows.length ? h('section', {}, h('h3', {}, d.list.title), h('ul', { class: 'rows' }, ...d.list.rows.map(([a, b, v, f]) => h('li', {}, h('div', {}, f ? h('button', { type: 'button', class: 'link', onclick: () => { closeSheet(); f(); } }, a) : h('b', {}, a), b ? h('span', {}, b) : null), h('strong', {}, v))))) : null,
    h('section', {}, h('h3', {}, 'What we can do'), h('ul', { class: 'do' }, ...d.moves.map((m, n) => h('li', {}, h('div', {}, h('b', {}, m.t), h('span', {}, [m.s, m.v].filter(Boolean).join(' '))), h('button', { type: 'button', class: n ? 'ghost' : 'btn', onclick: () => start(m, d) }, m.b))))),
    h('section', {}, h('h3', {}, 'How it runs'), flow(d.steps, true)),
    d.need.length ? h('section', {}, h('h3', {}, 'What would unlock more'), h('ul', { class: 'need' }, ...d.need.map(([a, b]) => h('li', {}, h('b', {}, a), h('span', {}, b))))) : null);
}
const showSource = ([name, ic, st, to, what, how, page]) => open(h('header', {}, h('span', { class: 'ico' }, icon(ic)), h('h2', {}, name), h('span', { class: 'st ' + ({ on: 'live', late: 'part' }[st] || 'none') }, { on: 'Loaded', late: 'Out of date' }[st] || 'Not connected')),
  h('p', { class: 'lead' }, what), h('dl', { class: 'now' }, to ? h('div', {}, h('dt', {}, 'Up to'), h('dd', {}, to)) : null, h('div', { class: 'w' }, h('dt', {}, st === 'off' ? 'What we need' : 'How it arrives'), h('dd', { class: 't' }, how))), page ? h('button', { type: 'button', class: 'btn', onclick: () => run({ go: page }) }, page === 'ask' ? `Add the new file in ${ASK}` : 'Open the page') : null);
const dept = (id) => showDept(X.D.find((d) => d.id === id));

/* a line of the last weeks, no axis: the shape only */
function trend(v) {
  const s = svgEl('svg', { viewBox: '0 0 100 26', preserveAspectRatio: 'none', class: 'tr', 'aria-hidden': 'true' }), a = Math.min(...v), z = Math.max(...v), p = v.map((y, n) => [n / (v.length - 1) * 100, 24 - (y - a) / (z - a || 1) * 22]);
  s.append(svgEl('path', { d: 'M0 26L' + p.map((q) => q.join(' ')).join('L') + 'L100 26z', class: 'a' }), svgEl('path', { d: 'M' + p.map((q) => q.join(' ')).join('L'), class: 'l' })); return s;
}

/* ---- the lines between the boxes ---- */
function wires() {
  const m = $('#co-map'), s = $('#co-wires'); if (!m || !m.offsetWidth) return; s.replaceChildren(); if (matchMedia('(max-width:1100px)').matches) return;
  const o = m.getBoundingClientRect(), at = (e) => { const r = e.getBoundingClientRect(); return { l: r.left - o.left, r: r.right - o.left, t: r.top - o.top, b: r.bottom - o.top, x: r.left - o.left + r.width / 2, y: r.top - o.top + r.height / 2 }; }, q = (c) => at($(c, m));
  s.setAttribute('width', o.width); s.setAttribute('height', o.height); s.setAttribute('viewBox', `0 0 ${o.width} ${o.height}`);
  const line = (d, c = '', end = true) => s.append(svgEl('path', { d, class: 'w ' + c, ...(end ? { 'marker-end': 'url(#co-arr)' } : {}) })), defs = svgEl('defs', {}), mk = svgEl('marker', { id: 'co-arr', viewBox: '0 0 8 8', refX: 7, refY: 4, markerWidth: 7, markerHeight: 7, orient: 'auto' }); mk.append(svgEl('path', { d: 'M0 0L8 4L0 8z' })); defs.append(mk); s.append(defs);
  const hub = q('.hub'), src = [...m.querySelectorAll('.src button')].map((e) => [at(e), e.classList.contains('off')]), y = src[0][0].b + 14, on = src.filter((r) => !r[1]);
  for (const [r, off] of src) line(`M${r.x} ${r.b}V${y}`, off ? 'off' : '', false);
  line(`M${on[0][0].x} ${y}H${on.at(-1)[0].x}`, '', false); const f = src.filter((r) => r[1]); if (f.length) line(`M${on.at(-1)[0].x} ${y}H${f.at(-1)[0].x}`, 'off', false); line(`M${hub.x} ${y}V${hub.t - 2}`);
  const k = q('.know'), dk = q('.desk'), hy = hub.y; line(`M${k.r} ${hy}H${hub.l - 2}`, 'both'); line(`M${hub.r} ${hy}H${dk.l - 2}`, 'you');
  const cards = [...m.querySelectorAll('.dep')].map(at), top = cards.filter((r) => Math.abs(r.t - cards[0].t) < 4), core = q('.core'), by = top[0].t - 18; line(`M${core.x} ${core.b}V${by}`, '', false); line(`M${top[0].x} ${by}H${top.at(-1).x}`, '', false); for (const r of top) line(`M${r.x} ${by}V${r.t - 2}`);
  const lp = q('.loop'), bot = Math.max(...cards.map((r) => r.b)); line(`M${lp.x} ${bot}V${lp.t - 2}`);
}

/* ---- the page ---- */
async function draw() {
  X = await facts(); X.D = departments(X); const x = X, D = X.D, st = (s) => D.filter((d) => d.state === s).length;
  const src = sources(x), q = h('input', { id: 'co-q', autocomplete: 'off', placeholder: 'Ask anything about the company', 'aria-label': `${ASK}` });
  const term = [[`sales ${x.WL}`, eurS(x.T.net), x.R ? pctS(pct(x.T.net, x.R.net)) : ''], ['stores', eurS(x.T.store), x.R ? pctS(pct(x.T.store, x.R.store)) : ''], ['e-shop', eurS(x.T.eshop), x.R ? pctS(pct(x.T.eshop, x.R.eshop)) : ''], ['like for like', '', pctS(x.lfl)], ['institute', eurS(x.n.spa), x.l ? pctS(pct(x.n.spa, x.l.spa)) : ''], ['own brand', eurS(x.n.own), x.l ? pctS(pct(x.n.own, x.l.own)) : ''], ['discount', share(x.depth(x.n), 1), ''], ['margin, estimated', share(x.margin, 1), ''], ['christmas sets', eurS(x.C.xmas.ty.net), pctS(pct(x.C.xmas.ty.net, x.C.xmas.ly.net))], ['returns', share(x.back(x.n), 1), ''], ['tickets with a card', share(x.C.card, 1), ''], ['meta ads, 7 days', x.A ? eurS(x.adSpend) : '—', '']];
  const card = (d) => h('article', { class: 'dep ' + d.state }, h('button', { type: 'button', class: 'face', onclick: () => showDept(d) }, h('span', { class: 'dtop' }, icon(d.icon), h('b', {}, d.name), pill(d.state)), h('span', { class: 'big' }, h('strong', {}, d.fig), d.delta ? h('span', { class: 'dl' }, d.delta[0]) : null, d.spark ? trend(d.spark) : null), h('span', { class: 'sub' }, d.sub), h('span', { class: 'sig' }, d.sig)), flow(d.steps), h('footer', {}, h('button', { type: 'button', class: 'act', onclick: () => start(d.moves[0], d) }, d.moves[0].b), h('button', { type: 'button', class: 'del', onclick: () => showDept(d) }, d.moves.length > 1 ? `${d.moves.length} actions` : 'Details')));
  const cyl = (n, v, s, page, c) => h('button', { type: 'button', class: 'cyl ' + c, onclick: () => run({ go: page }) }, h('i'), h('b', {}, n), h('span', {}, v), h('small', {}, s));
  const loop = [['New tills', x.late > 0 ? `${x.late} week${x.late > 1 ? 's' : ''} missing` : 'up to date', x.late > 0 ? 'late' : '', () => run({ go: 'ask' })], ['Read the week', x.WL, '', () => run({ go: 'home' })], ['Propose', `${D.flatMap((d) => d.moves.filter((m) => m.desk)).length} moves`, '', () => $('#co-desk').scrollIntoView({ block: 'center' })], ['You decide', '…', 'you', () => { tab = 'todo'; desk(); $('#co-desk').scrollIntoView({ block: 'center' }); }, 'decide'], [`${BRAND} builds`, '…', '', () => { tab = 'run'; desk(); $('#co-desk').scrollIntoView({ block: 'center' }); }, 'build'], ['Tills check it', '…', '', () => { tab = 'done'; desk(); $('#co-desk').scrollIntoView({ block: 'center' }); }, 'check']];
  box.replaceChildren(
    h('header', { class: 'head' }, h('div', {}, h('h1', {}, 'Control room'), h('p', { class: 'period' }, `${x.WL} · ${range(x.wk.d0, x.wk.d1)}${x.ref ? ', against ' + x.ref : ''}`)), h('p', { class: 'legend' }, h('span', { class: 's-live' }, h('i'), 'The tool does it'), h('span', { class: 's-you' }, h('i'), 'You decide'), h('span', { class: 's-part' }, h('i'), 'Partly'), h('span', { class: 's-none' }, h('i'), 'Not built'))),
    h('div', { id: 'co-map' }, wireBox(),
      h('div', { class: 'src' }, ...src.map((r) => h('button', { type: 'button', class: r[2], onclick: () => showSource(r) }, icon(r[1]), h('b', {}, r[0]), h('small', {}, r[3] ? 'to ' + r[3] : 'missing')))),
      h('div', { class: 'mid' },
        h('div', { class: 'know' }, cyl('Sales', `${n0(x.S.weeks.length)} weeks`, 'stores and e-shop', 'sales', 'c1'), cyl('Customers', nS(x.ov.model.customers), 'loyalty cards', 'customers', 'c2'), cyl('Products', n0(x.P.list.length), 'on sale in 12 months', 'products', 'c3')),
        h('div', { class: 'core' },
          h('div', { class: 'hub' }, h('b', {}, `${BRAND}`), h('p', {}, 'Reads all of it, explains it, and builds the file, the slide or the list.'), h('form', { onsubmit: (e) => { e.preventDefault(); const v = q.value.trim(); if (v) { q.value = ''; sendAsk(v); } else location.hash = '#ask'; } }, q, h('button', { type: 'submit', class: 'btn' }, 'Ask'))),
          h('div', { class: 'bot' }, h('section', { class: 'term' }, h('h2', {}, 'This week'), h('table', {}, h('tbody', {}, ...term.map(([a, b, c]) => h('tr', {}, h('th', { scope: 'row' }, a), h('td', {}, b), h('td', { class: c.startsWith('−') ? 'dn' : c ? 'pl' : null }, c)))))),
            h('section', { class: 'alr' }, h('h2', {}, 'What interrupts the week'), h('div', {}, ...alerts(x).map(([lv, a, b, f]) => h('button', { type: 'button', class: lv, onclick: () => typeof f === 'string' ? dept(f) : f() }, h('i'), h('b', {}, a), h('span', {}, b))))))),
        h('aside', { class: 'desk', id: 'co-desk' })),
      h('div', { class: 'deps' }, ...D.map(card)),
      h('ol', { class: 'loop', 'aria-label': 'The weekly loop' }, ...loop.map(([n, v, c, f, id]) => h('li', { class: c }, h('button', { type: 'button', onclick: f }, h('b', {}, n), h('span', { id: id ? 'co-l-' + id : null }, v)))))),
    h('details', { class: 'how' }, h('summary', {}, 'How this is worked out'), h('dl', {}, ...[['Sales', 'Stores and e-shop are the figures of Home and Sales, gift cards included.'], ['Discount, institute, own brand, suppliers, margin, returns', `Without gift cards, ${range(x.C.start, x.C.end)}. They are rebuilt with each new week of tills.`], ['Like for like', 'Stores with more than €1,000 of sales in both weeks.'], ['Sudden stops', 'Everyday products whose store sales fell by more than 60% against both the week before and October, so that the end of an offer is not taken for a shortage.'], ['Margin', 'Latest purchase price, products with a cost only, before supplier bonuses.'], ['Your decisions', `Starting one sends the request to ${BRAND}. In this demo they are kept until you close the page. A list can be judged 30 days later, the rest after a week. Nothing is ever sent to a customer, an ad or a price from here.`]].map(([a, b]) => h('div', {}, h('dt', {}, a), h('dd', {}, b))))));
  desk(); ro ||= new ResizeObserver(() => requestAnimationFrame(wires)); ro.disconnect(); ro.observe($('#co-map'));
}
const wireBox = () => { const s = svgEl('svg', { id: 'co-wires', 'aria-hidden': 'true' }); return s; };
export async function init() {
  box = $('#v-company'); await draw(); if (started) return; started = true;
  whenReady(() => { if (cap.db && !sub) sub = cap.db.collection('decisions').onSnapshot((s) => { kept = s.docs.map((d) => ({ id: d.id, ...d.data() })); desk(); }, () => note('Your past decisions could not be loaded.')) || 1; });
}
