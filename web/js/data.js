/* Typed access to the data files. */
import { J } from './core.js';

const memo = (f) => { let p; return () => p || (p = f().catch((e) => { p = null; throw e; })); };

/** Files written by appdata.packed(): rows as arrays, text columns coded as positions in dims. */
function unpack({ cols, dims, rows }) {
  return rows.map((r) => { const o = {}; for (let i = 0; i < cols.length; i++) o[cols[i]] = dims[cols[i]] ? dims[cols[i]][r[i]] : r[i]; return o; });
}
export const overview = () => J('overview');
export const audienceCube = memo(async () => unpack(await J('audience_cube')));
export const storeCube = memo(async () => unpack(await J('audience_stores')));
export const products = memo(async () => { const { cols, rows } = await J('products'); return rows.map((r) => Object.fromEntries(cols.map((c, i) => [c, r[i]]))); });
const NOMEDIA = { daily: [], campaigns: [], files: [], crm: [], crm_years: [], crm_monthly: [] };
export const media = () => J('media').catch(() => NOMEDIA);
export const web = () => J('web').catch(() => null);
export const ads = () => J('ads').catch(() => null);

/** Weekly sales with comparisons. `i` is a position in `weeks`. */
export const sales = memo(async () => {
  const D = await J('weeks'), W = D.weeks, pos = Object.fromEntries(W.map((w, i) => [w.w, i]));
  const at = (dim, key, measure, i) => i == null ? null : D[dim][measure][D[dim].keys.indexOf(key)]?.[i] ?? null;
  const S = {
    ...D, pos, last: W.length - 1,
    label: (i) => W[i].w.slice(5).replace('W0', 'W'), year: (i) => W[i].w.slice(0, 4),
    ly: (i) => pos[(+W[i].w.slice(0, 4) - 1) + W[i].w.slice(4)] ?? null,
    pw: (i) => i > 0 && Date.parse(W[i].d0) - Date.parse(W[i - 1].d1) === 864e5 ? i - 1 : null,
    at,
    total(i) {
      if (i == null) return null;
      const t = {}; for (const m of ['net', 'gross', 'disc', 'tickets', 'card', 'stores']) t[m] = D.channel.keys.reduce((a, k) => a + (at('channel', k, m, i) || 0), 0);
      t.stores = at('channel', 'Stores', 'stores', i); t.basket = t.net / t.tickets; t.depth = -t.disc / t.gross;
      t.store = at('channel', 'Stores', 'net', i); t.eshop = at('channel', 'E-shop', 'net', i); return t;
    },
    /** One line per brand, category or store: this week, the compared week and the change. */
    table: (dim, i, c) => D[dim].keys.map((k, n) => ({ k, net: D[dim].net[n][i], ref: c == null ? null : D[dim].net[n][c], n, gross: D[dim].gross?.[n][i], disc: D[dim].disc?.[n][i], tickets: D[dim].tickets?.[n][i], eshop: D[dim].eshop?.[n][i] })).filter((r) => r.net || r.ref),
    days: D.daily.rows.map((r) => Object.fromEntries(D.daily.cols.map((c, n) => [c, r[n]]))),
  };
  S.byDay = Object.fromEntries(S.days.map((r) => [r.d, r]));
  return S;
});
