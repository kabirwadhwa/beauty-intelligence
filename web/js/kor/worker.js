/* Runs Python (Pyodide) away from the page, so the chat stays responsive and a long run can be stopped. */
const V = new URL('../../vendor/', import.meta.url).href;
let py, kit, seq = 0; const waits = new Map(), had = new Set();
const say = (m, t) => self.postMessage(m, t || []);
const askPage = (kind, path) => new Promise((ok, no) => { const id = ++seq; waits.set(id, [ok, no]); say({ kind, id, path }); });
// The page fetches for the worker: its own files, and the engine's binaries (WebAssembly, packages), which live in the project folder.
const base = new URL('..', V).href, asset = (p) => askPage('asset', p), binary = (p) => askPage('runtime', p), outside = self.fetch.bind(self);
self.fetch = async (u, o) => { const s = String(u?.url || u).split('?')[0]; if (!s.startsWith(base)) return outside(u, o); const p = s.slice(base.length), f = p.split('/').pop(), bin = /\.(wasm|zip)$/.test(f); return new Response(await (bin ? binary(f) : asset(p)), { headers: { 'content-type': f.endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream' } }); };
const mkdirs = (p) => { let d = ''; for (const s of p.split('/').slice(1, -1)) { d += '/' + s; try { py.FS.mkdir(d); } catch { /* there already */ } } };
async function wheels(names) {
  const list = JSON.parse(new TextDecoder().decode(await binary('wheels.json'))), todo = [];
  const add = (n) => { const w = list[n]; if (!w) throw new Error(`Package ${n} is not available here. Available: ${Object.keys(list).join(', ')}`); if (had.has(n)) return; had.add(n); (w.needs || []).forEach(add); todo.push([n, w]); };
  names.forEach(add);
  const got = await Promise.all(todo.map(async ([n, w]) => { return [n, w, await binary('wheels/' + w.file)]; }));
  const dir = py.runPython('import site; site.getsitepackages()[0]'); for (const [, , b] of got) await py.unpackArchive(b, 'wheel', { extractDir: dir });
  py.runPython('import importlib; importlib.invalidate_caches()');
}
async function boot({ manifest, core }) {
  say({ kind: 'progress', text: 'Starting the analysis engine' });
  const { loadPyodide } = await import(V + 'pyodide.js'); py = await loadPyodide({ indexURL: V, checkIntegrity: false, stdout: () => {}, stderr: () => {} });
  say({ kind: 'progress', text: 'Loading Python, Excel and PowerPoint tools' }); await wheels(core);
  py.registerJsModule('bridge', {
    fetch: async (p) => { const b = await askPage('store', p); const f = '/data/' + p; mkdirs(f); py.FS.writeFile(f, b); },
    project: async (p, to) => { const b = await askPage('project', p); py.FS.writeFile(to, b); },
    packages: (j) => wheels(JSON.parse(j)), emit: (j) => say({ kind: 'emit', data: JSON.parse(j) }) });
  const src = new TextDecoder().decode(await binary('kit.py'));
  py.FS.writeFile('/home/pyodide/kit.py', src); kit = py.pyimport('kit');
  say({ kind: 'progress', text: 'Opening the sales data' }); await kit.start(JSON.stringify(manifest));
}
const API = {
  boot, run: ({ code }) => kit.run(code),
  put: ({ name, bytes }) => { py.FS.writeFile('/work/' + name, bytes); return true; },
  get: ({ name }) => py.FS.readFile('/work/' + name),
  list: () => { const m = kit.files(), o = m.toJs({ dict_converter: Object.fromEntries }); m.destroy(); return Object.entries(o).map(([name, [t, size]]) => ({ name, t: String(t), size: Number(size) })); },
  drop: ({ name }) => { try { py.FS.unlink('/work/' + name); } catch { /* gone */ } return true; },
  book: ({ name }) => py.runPython('import json, kit\nlambda p: json.dumps(kit.workbook_view(p), ensure_ascii=False)')(name),
  deck: ({ name }) => py.runPython('import json, kit\nlambda p: json.dumps(kit.deck_view(p), ensure_ascii=False)')(name),
  cell: ({ name, sheet, ref, text }) => { kit.set_cell(name, sheet, ref, text); return true; },
  undo: ({ name }) => kit.undo(name),
  tillChunk: ({ name, bytes, cols }) => { py.FS.writeFile('/data/' + name, bytes); return kit.till_chunk(name, JSON.stringify(cols)); },
  tillFinish: () => kit.till_finish(), tillClear: () => { kit.till_clear(); return true; }, grab: ({ path }) => py.FS.readFile('/data/' + path) };
self.onmessage = async ({ data: m }) => {
  if (m.reply) { const w = waits.get(m.reply); waits.delete(m.reply); m.error ? w[1](new Error(m.error)) : w[0](m.bytes); return; }
  try { const r = await API[m.call](m.args || {}); say({ done: m.id, result: r }, r instanceof Uint8Array ? [r.buffer] : []); }
  catch (e) { say({ done: m.id, error: String(e.message || e).slice(-1500) }); }
};
