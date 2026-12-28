/* Typed access to the data files. */
import { J } from './core.js';
import { merge } from './weeks.js';

const memo = (f) => { let p; return () => p || (p = f().catch((e) => { p = null; throw e; })); };

/** Files written by appdata.packed(): rows as arrays, text columns coded as positions in dims. */
function unpack({ cols, dims, rows }) {
  return rows.map((r) => { const o = {}; for (let i = 0; i < cols.length; i++) o[cols[i]] = dims[cols[i]] ? dims[cols[i]][r[i]] : r[i]; return o; });
}
export const overview = () => J('overview');
export const audienceCube = memo(async () => unpack(await J('audience_cube')));
export const storeCube = memo(async () => unpack(await J('audience_stores')));
export const products = memo(async () => { const P = await J('products'); const list = unpack(P);
  for (const r of list) {   // price against competitors: the same size only, since a gap above 35% is nearly always another format or a refill
    const S = P.seen[r.e] || {}, fair = (k, v) => v && r.p && S[k]?.[4] !== false && r.p / v < 1.35 && r.p / v > .65 ? v : null;
    r.s0 = fair('s', r.sp); r.n0 = fair('n', r.np); const c = [r.s0, r.n0].filter(Boolean); r.low = c.length ? Math.min(...c) : null; r.gap = r.low ? r.p / r.low - 1 : null; r.odd = !!(r.sp || r.np) && !c.length;
  }
  return { ...P, list }; });
const NOMEDIA = { daily: [], campaigns: [], files: [], crm: [], crm_years: [], crm_monthly: [] };
export const media = () => J('media').catch(() => NOMEDIA);
export const web = () => J('web').catch(() => null);
export const ads = () => J('ads').catch(() => null);

/** Weeks from till files added in Ask KOR, kept in this browser. */
const added = () => new Promise((ok) => { const r = indexedDB.open('analyst', 1), end = (v) => ok(v || []); r.onerror = () => end();
  r.onupgradeneeded = () => { r.result.createObjectStore('data'); r.result.createObjectStore('files'); };
  r.onsuccess = () => { try { const q = r.result.transaction('data').objectStore('data').get('overlay|manifest'); q.onsuccess = () => { r.result.close(); end(q.result?.weeks); }; q.onerror = () => end(); } catch { end(); } }; });
let weekly;
/** Weekly sales with comparisons. `i` is a position in `weeks`. */
export const sales = () => weekly || (weekly = build().catch((e) => { weekly = null; throw e; }));
export function reloadSales() { weekly = null; dispatchEvent(new Event('sales:new')); }
async function build() {
  const D = merge(structuredClone(await J('weeks')), await added().catch(() => [])), W = D.weeks, pos = Object.fromEntries(W.map((w, i) => [w.w, i]));
  const at = (dim, key, measure, i) => i == null ? null : D[dim][measure][D[dim].keys.indexOf(key)]?.[i] ?? null;
  const lat = Object.fromEntries(D.like.weeks.map((w, n) => [pos[w], n]));   // weeks that also have figures for promotion tickets only
  const S = {
    ...D, pos, last: W.length - 1,
    label: (i) => W[i].w.slice(5).replace('W0', 'W'), year: (i) => W[i].w.slice(0, 4),
    ly: (i) => pos[(+W[i].w.slice(0, 4) - 1) + W[i].w.slice(4)] ?? null,
    pw: (i) => i > 0 && Date.parse(W[i].d0) - Date.parse(W[i - 1].d1) === 864e5 ? i - 1 : null,
    at,
    /** Some weeks hold only tickets with a promotion. Comparing with one uses the promotion tickets of both weeks. */
    promoOnly: (i, c) => c != null && !!(W[i].promo_only || W[c].promo_only),
    pair: (i, c) => { const p = S.promoOnly(i, c); return [S.total(i, p), S.total(c, p)]; },
    total(i, promo) {
      if (i == null) return null;
      const src = promo ? D.like : D, j = promo ? lat[i] : i, at = (dim, key, measure) => src[dim][measure][src[dim].keys.indexOf(key)]?.[j] ?? null;
      const t = {}; for (const m of ['net', 'gross', 'disc', 'tickets', 'card', 'stores']) t[m] = D.channel.keys.reduce((a, k) => a + (at('channel', k, m) || 0), 0);
      t.stores = at('channel', 'Stores', 'stores'); t.basket = t.net / t.tickets; t.depth = -t.disc / t.gross;
      t.store = at('channel', 'Stores', 'net'); t.eshop = at('channel', 'E-shop', 'net'); return t;
    },
    /** One line per brand, category or store: this week, the compared week and the change. */
    table: (dim, i, c) => {
      const p = S.promoOnly(i, c), X = (p ? D.like : D)[dim], a = p ? lat[i] : i, b = p ? lat[c] : c, row = p ? Object.fromEntries(X.keys.map((k, n) => [k, n])) : null;
      return D[dim].keys.map((k, n) => { const m = p ? row[k] ?? -1 : n, v = (f, j) => X[f]?.[m]?.[j]; return { k, net: v('net', a) ?? null, ref: c == null ? null : v('net', b) ?? null, n, gross: v('gross', a), disc: v('disc', a), tickets: v('tickets', a), eshop: v('eshop', a) }; }).filter((r) => r.net || r.ref);
    },
    days: D.daily.rows.map((r) => Object.fromEntries(D.daily.cols.map((c, n) => [c, r[n]]))),
  };
  S.byDay = Object.fromEntries(S.days.map((r) => [r.d, r]));
  return S;
}
