/* Where things are kept: project files (read), this browser's cache, and the person's own saved chats. */
const ROOT = 'beauty-intel/employee/', MAX = 25 * 2 ** 20;
export const bytesToText = (b) => new TextDecoder().decode(b);
const idb = (() => { let p; const open = () => p || (p = new Promise((ok, no) => { const r = indexedDB.open('analyst', 1); r.onupgradeneeded = () => { r.result.createObjectStore('data'); r.result.createObjectStore('files'); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }));
  const tx = (s, mode, f) => open().then((d) => new Promise((ok, no) => { const q = f(d.transaction(s, mode).objectStore(s)); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }));
  return { get: (s, k) => tx(s, 'readonly', (o) => o.get(k)).catch(() => undefined), set: (s, k, v) => tx(s, 'readwrite', (o) => o.put(v, k)).then(() => true, () => false), del: (s, k) => tx(s, 'readwrite', (o) => o.delete(k)).catch(() => {}), keys: (s) => tx(s, 'readonly', (o) => o.getAllKeys()).catch(() => []) }; })();
const cap = (name, ms = 70000) => Promise.race([window.claude ? window.claude.use(name).catch(() => null) : null, new Promise((ok) => setTimeout(() => ok(null), ms))]);
export { idb, cap };

/** Every read of the project goes through one line: one call at a time, the person's own request first. When the service asks for a pause, the whole line pauses and goes on; nothing is dropped. */
const SOFT = ['rate_limited', 'changed', 'unavailable', 'upstream_error'], sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export function createLine({ gap = 150, patience = 10 * 60000, onwait = () => {} } = {}) {
  const jobs = [], stats = { calls: 0, limited: 0, errors: {}, waited: 0 }; let on = false, hold = 0;
  const timed = (f) => { let t; return Promise.race([f(), new Promise((_, no) => { t = setTimeout(() => no({ code: 'unavailable', message: 'No answer after two minutes' }), 120000); })]).finally(() => clearTimeout(t)); };
  async function go() {
    if (on) return; on = true;
    while (jobs.length) {
      const w = hold - Date.now(); if (w > 0) { if (w > 1500) onwait(Math.ceil(w / 1000)); await sleep(w); }
      let i = 0; for (let k = 1; k < jobs.length; k++) if (jobs[k].rank.now && !jobs[i].rank.now) i = k;
      const j = jobs.splice(i, 1)[0]; stats.calls++;
      try { j.ok(await timed(j.f)); hold = Date.now() + (j.rank.now ? gap : gap * 5); }
      catch (e) {
        const code = e?.code || 'unknown'; stats.errors[code] = (stats.errors[code] || 0) + 1; if (code === 'rate_limited') stats.limited++;
        if (!SOFT.includes(code) || Date.now() - j.since > patience) j.no(e);
        else { const ms = Math.min(60000, Math.max(e.retryAfterMs || 0, 1500 * 2 ** Math.min(j.tries++, 5))); stats.waited += ms; hold = Date.now() + ms; jobs.unshift(j); }
      }
    }
    on = false;
  }
  return { stats, add: (f, rank = { now: true }) => new Promise((ok, no) => { jobs.push({ f, rank, ok, no, tries: 0, since: Date.now() }); go(); }) };
}
const unpack = (b) => { const n = new DataView(b.buffer, b.byteOffset).getUint32(0, true), idx = JSON.parse(bytesToText(b.subarray(4, 4 + n))), at = 4 + n; return { has: (k) => k in idx, get: (k) => b.slice(at + idx[k][0], at + idx[k][0] + idx[k][1]) }; };

export function projectFiles({ onwait } = {}) {
  const api = cap('files'), line = createLine({ onwait }); let prefix, begun, onload = () => {}; const jobs = new Map(), over = new Set();   // over: sales files the person added on this computer, newer than the project's
  const need = async () => { const f = await api; if (!f) throw new Error('This view cannot open the project files. Open the tool from your own Claude account.'); return f; };
  const say = (e, path) => new Error({ not_found: `File not found in the project: ${path}`, not_granted: 'Access to the project files was not allowed. Reload the page and choose Allow.', rate_limited: 'The project files did not answer for ten minutes.' }[e?.code] || e?.message || 'The project files cannot be read right now');
  const root = () => prefix || (prefix = need().then(async (f) => { let cursor; do { const c = cursor, r = await line.add(() => f.list(c ? { cursor: c } : {})); const hit = r.entries.find((e) => /(^|\/)beauty-intel\/?$/.test(e.path)); if (hit) return hit.path.replace(/beauty-intel\/?$/, ''); cursor = r.cursor; } while (cursor); return ''; }).catch((e) => { prefix = null; throw say(e, 'the project folder'); }));
  const clean = (p) => String(p || '').replace(/^\/?mnt\/project-files\//, '').replace(/^\/+/, '');
  async function read(path, rank) {
    path = clean(path); const f = await need(), at = await root() + path;
    for (let turn = 0; ; turn++) try {
      const a = await line.add(() => f.read(at), rank); onload(a.bytes.length); if (a.bytes.length >= a.size) return a.bytes;
      const out = new Uint8Array(a.size); out.set(a.bytes); let o = a.bytes.length;
      while (o < a.size) { const from = o, g = await line.add(() => f.read(at, { offset: from, length: Math.min(MAX, a.size - from) }), rank); if (g.revision !== a.revision) throw { code: 'changed', message: 'The file changed while it was read.' }; if (!g.bytes.length) throw { code: 'unavailable', message: 'The file ended early.' }; out.set(g.bytes, o); o += g.bytes.length; onload(g.bytes.length); }
      return out;
    } catch (e) { if (e?.code === 'changed' && turn < 3) continue; throw say(e, path); }
  }
  /** One read per file, whoever asks. A file already waiting in the background moves to the front when the person needs it. */
  function kept(key, path, now = true) {
    const j = jobs.get(key); if (j) { if (now) j.rank.now = true; return j.p; }
    const rank = { now }, p = (async () => { const hit = await idb.get('data', key); if (hit) return hit; const b = await read(ROOT + path, rank); await idb.set('data', key, b); return b; })().finally(() => jobs.delete(key));
    jobs.set(key, { p, rank }); return p;
  }
  const sized = async (key, path, want) => { let b = await kept(key, path); if (b.length !== want) { await idb.del('data', key); b = await read(ROOT + path); if (b.length !== want) throw new Error('The project files are being updated. Try again in a minute.'); await idb.set('data', key, b); } return b; };
  const begin = () => begun || (begun = (async () => { const s = unpack(await read(ROOT + 'page/start.bin')), info = JSON.parse(bytesToText(s.get('info.json'))); over.clear(); const o = await idb.get('data', 'overlay|manifest');
    if (o && o.manifest.to > info.manifest.to) { info.manifest = { ...o.manifest, built: info.manifest.built }; for (const k of await idb.keys('data')) if (String(k).startsWith('overlay|') && k !== 'overlay|manifest') over.add(k.slice(8)); }
    const good = [...(over.size ? ['overlay|'] : []), info.manifest.built + '|', 'engine|' + info.engine.id, 'base|' + info.base.id, 'package|']; (await idb.keys('data')).filter((k) => !good.some((g) => String(k).startsWith(g))).forEach((k) => idb.del('data', k)); return { s, info }; })().catch((e) => { begun = null; throw e; }));
  const once = (get) => { let p; return () => p || (p = get().catch((e) => { p = null; throw e; })); };
  const openEngine = once(async () => { const { info } = await begin(); return unpack(await sized('engine|' + info.engine.id, 'page/engine.bin', info.engine.size)); });
  const openBase = once(async () => { const { info } = await begin(); return unpack(await sized('base|' + info.base.id, 'page/base.bin', info.base.size)); });
  return {
    set onload(f) { onload = f; }, read: (p) => read(p), stats: line.stats,
    info: async () => (await begin()).info, handbook: async () => bytesToText((await begin()).s.get('handbook.md')),
    /** A file of the data store, kept in this browser until a newer store is made. */
    async store(path, now = true) { await begin(); if (over.has(path)) { const b = await idb.get('data', 'overlay|' + path); if (b) return b; } if (!path.includes('/') && now) { const b = await openBase(); if (b.has(path)) return b.get(path); } const { info } = await begin(); return kept(info.manifest.built + '|' + path, 'data/' + path, now); },
    async has(path) { const { info } = await begin(); if (over.has(path)) return true; return (await idb.keys('data')).includes(info.manifest.built + '|' + path); },
    /** Keeps the sales files made from an extract the person added. They stay on this computer, on top of the project's, until the project's own go further. */
    async adopt(manifest, files, weeks) {
      const { info } = await begin(), was = (await idb.get('data', 'overlay|manifest'))?.weeks || [], fresh = new Set(weeks.map((w) => w.w));
      for (const [path, bytes] of files) { if (!await idb.set('data', 'overlay|' + path, bytes)) throw new Error('This browser has no room to keep the new sales files. They work until you close the page.'); over.add(path); }
      Object.assign(info.manifest, manifest, { built: info.manifest.built }); await idb.set('data', 'overlay|manifest', { manifest: { ...info.manifest }, at: Date.now(), weeks: [...was.filter((w) => !fresh.has(w.w)), ...weeks] });
    },
    /** The engine's own parts. */
    async runtime(path) { const { s } = await begin(); if (s.has(path)) return s.get(path); const e = await openEngine(); return e.has(path) ? e.get(path) : kept('package|' + path, 'runtime/' + path); },
    async list(folder) { folder = clean(folder); const f = await need(), at = await root() + folder, out = []; let cursor; try { do { const c = cursor, r = await line.add(() => f.list({ ...(at ? { path: at.replace(/\/$/, '') } : {}), ...(c ? { cursor: c } : {}) })); const cut = (await root()).length; for (const e of r.entries) out.push({ path: e.path.slice(cut) + (e.isDirectory ? '/' : ''), size: e.isDirectory ? undefined : e.size, created: e.createdAt?.slice(0, 10) }); cursor = r.cursor; } while (cursor && out.length < 1500); } catch (e) { throw say(e, folder); } return out; } };
}

/** The data files a piece of analysis reads, from the tables and dates written in it. Same rule as sql() in kit.py. */
export function partsFor(code, m) {
  const words = new Set(code.toLowerCase().match(/[a-z_]+/g) || []), out = new Set(), D = "(?:date\\s*|timestamp\\s*)?'(20\\d\\d-\\d\\d-\\d\\d)[^']*'", spans = [];
  let rest = code; for (const p of [`between\\s+${D}\\s+and\\s+${D}`, `>=?\\s*${D}\\s+and\\s+[\\w.]+\\s*<=?\\s*${D}`]) rest = rest.replace(new RegExp(p, 'gi'), (_, a, b) => { spans.push([a, b]); return ' '; });
  for (const [, d] of rest.matchAll(/(20\d\d-\d\d-\d\d)/g)) spans.push([d, d]);
  const month = (d) => d.slice(0, 7), quarter = (d) => `${d.slice(0, 4)}-Q${Math.ceil(+d.slice(5, 7) / 3)}`;
  for (const [t, kind, f] of [['sales', 'lines', month], ['lines', 'lines', month], ['tickets', 'tickets', quarter], ['ticket_promos', 'ticket_promos', quarter]]) if (words.has(t)) for (const [a, b] of spans) for (const p of m[kind]) if (p >= f(a) && p <= f(b)) out.add(`${kind}/${p}.parquet`);
  return [...out];
}

/** Chats and lasting notes, private to the person. Falls back to this browser when the page has no database. */
export async function saved() {
  const [db, user] = await Promise.all([cap('db'), cap('user')]); let id; try { id = user && await user.id(); } catch { /* signed out */ }
  if (db && id) { const c = db.collection('data/users/' + id); return { where: 'account', async all() { const r = await c.get(); return r.docs.map((d) => ({ id: d.id, ...structuredClone(d.data()) })); }, set: (k, v) => db.doc(`data/users/${id}/${k}`).set(v), del: (k) => db.doc(`data/users/${id}/${k}`).delete() }; }
  const L = { read: () => { try { return JSON.parse(localStorage.getItem('analyst') || '{}'); } catch { return {}; } }, write: (o) => { try { localStorage.setItem('analyst', JSON.stringify(o)); } catch { /* full */ } } };
  return { where: 'browser', all: async () => Object.entries(L.read()).map(([k, v]) => ({ id: k, ...v })), set: async (k, v) => { const o = L.read(); o[k] = v; L.write(o); }, del: async (k) => { const o = L.read(); delete o[k]; L.write(o); } };
}
