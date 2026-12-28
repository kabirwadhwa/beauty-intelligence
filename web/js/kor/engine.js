/* The page's side of the Python engine: starts it, feeds it data files, and brings it back when it stops. A start that fails is never kept: the next request starts again. */
const readAsset = async (p) => { for (let i = 0; ; i++) try { const r = await fetch(p); if (!r.ok) throw new Error(`Part of the page did not load (${p})`); return new Uint8Array(await r.arrayBuffer()); } catch (e) { if (i > 3) throw e; await new Promise((r) => setTimeout(r, 800 * 2 ** i)); } };
const BROKEN = /fatally failed|memory access out of bounds|unreachable|null function|Maximum call stack|could not start/i;
export function createEngine({ readStore, readProject, readRuntime, getInfo, getFiles, onProgress, onEmit }) {
  let w, ready = null, n = 0, restarts = 0; const calls = new Map();
  const call = (name, args, transfer) => new Promise((ok, no) => { const id = ++n; calls.set(id, [ok, no]); w.postMessage({ call: name, id, args }, transfer || []); });
  const close = (why) => { if (w) { w.terminate(); w = null; } ready = null; const all = [...calls.values()]; calls.clear(); for (const [, no] of all) no(new Error(why)); };
  async function open() {
    const info = await getInfo(); if (w) w.terminate();
    const me = w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
    me.onerror = (e) => { if (me === w) close('The engine could not start: ' + (e.message || 'unknown reason')); };
    me.onmessage = async ({ data: m }) => {
      if (m.done) { const c = calls.get(m.done); calls.delete(m.done); if (c) m.error ? c[1](new Error(m.error)) : c[0](m.result); return; }
      if (m.kind === 'progress') return onProgress(m.text);
      if (m.kind === 'emit') return onEmit(m.data);
      try { const bytes = await ({ store: readStore, project: readProject, asset: readAsset, runtime: readRuntime })[m.kind](m.path); me.postMessage({ reply: m.id, bytes }); } catch (e) { me.postMessage({ reply: m.id, error: String(e.message || e) }); }
    };
    await call('boot', { manifest: info.manifest, core: info.core });
    for (const f of getFiles()) await call('put', { name: f.name, bytes: f.bytes });
  }
  const ensure = () => ready || (ready = open().catch((e) => { if (w) close('The engine stopped'); ready = null; throw e; }));
  const later = (name) => async (args, t) => { await ensure(); try { return await call(name, args, t); } catch (e) { if (BROKEN.test(e.message)) { close('restarted'); restarts++; ensure().catch(() => {}); throw new Error('The Python session ran out of memory and was restarted. Variables are gone, files are kept. Do it again in smaller steps: aggregate in SQL, fewer months at a time.'); } throw e; } };
  return {
    ensure, get restarts() { return restarts; }, run: later('run'), put: later('put'), get: later('get'), list: later('list'), drop: later('drop'), cell: later('cell'), undo: later('undo'),
    tillChunk: later('tillChunk'), tillFinish: async () => JSON.parse(await later('tillFinish')()), tillClear: later('tillClear'), grab: later('grab'),
    book: async (a) => JSON.parse(await later('book')(a)), deck: async (a) => JSON.parse(await later('deck')(a)),
    /** Ends a run that takes too long. Files are put back, Python variables are lost. */
    restart() { close('stopped'); restarts++; return ensure(); } };
}
