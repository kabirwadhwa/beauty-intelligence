/* Adds weeks worked out from the tickets to the weekly figures. Used for the data file itself and for till files added in Ask KOR. */
const DIMS = { channel: ['net', 'gross', 'disc', 'tickets', 'stores', 'card'], category: ['net', 'gross', 'disc'], brand: ['net', 'gross', 'disc', 'eshop'], store: ['net', 'tickets'] };
const OTHER = { category: '?', brand: 'OTHER BRANDS' };
/** The house brand is coded under many names that change from year to year. One line keeps years comparable. */
const own = (k) => k === 'M.' || /^MARIONNAUD\b/.test(k) ? 'MARIONNAUD' : k;
export const empty = (brands) => ({ weeks: [], ...blank(brands), like: { weeks: [], ...blank(brands) }, daily: { cols: ['d', 'net', 'eshop', 'tickets', 'gross', 'disc', 'pnet', 'ptickets'], rows: [] }, promos: {}, products: {} });
const blank = (brands) => Object.fromEntries(Object.entries(DIMS).map(([d, ms]) => { const keys = d === 'brand' ? [...brands, OTHER.brand] : d === 'channel' ? ['Stores', 'E-shop'] : []; return [d, { keys, ...Object.fromEntries(ms.map((m) => [m, keys.map(() => [])])) }]; }));

/** Puts one week at the end of every series. A key without sales gets null; a brand outside the list goes to "other". */
function put(X, week, n) {
  for (const [d, ms] of Object.entries(DIMS)) {
    const D = X[d], got = new Map();
    for (const [key, ...v] of week[d]) {
      let k = d === 'brand' ? own(key ?? '?') : key ?? '?'; if (!D.keys.includes(k)) { if (d === 'brand') k = OTHER.brand; if (!D.keys.includes(k)) { D.keys.push(k); for (const m of ms) D[m].push(Array(n).fill(null)); } }
      const o = got.get(k); got.set(k, o ? o.map((x, i) => (x || 0) + (v[i] || 0)) : v);
    }
    D.keys.forEach((k, i) => ms.forEach((m, j) => { const v = got.get(k)?.[j]; D[m][i].push(v == null ? null : v); }));
  }
}
export function merge(D, weeks) {
  for (const w of [...weeks].sort((a, b) => a.d0 < b.d0 ? -1 : 1)) {
    const last = D.weeks[D.weeks.length - 1]; if (last && w.d0 <= last.d0) continue;
    const t = (x) => x.channel.reduce((a, r) => a + r[4], 0), all = t(w), promo = t(w.like);
    put(D, w, D.weeks.length); put(D.like, w.like, D.like.weeks.length); D.like.weeks.push(w.w);
    D.weeks.push({ w: w.w, d0: w.d0, d1: w.d1, promo_only: w.d0 < '2025-12-01' || promo / all > .95 });
    D.daily.rows.push(...w.daily.map((r) => r.map((v, i) => i && v == null ? 0 : v))); if (w.promos.length) D.promos[w.w] = w.promos; D.products[w.w] = w.products;
  }
  return D;
}
