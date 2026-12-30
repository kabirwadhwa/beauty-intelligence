/* Ask KOR: the chat, the files beside it, the regular reports and new till files. Runs inside its own shadow root, so nothing here touches the rest of the tool. */
import { h, markdown, table, chart, compute, diffBooks, grid, slides } from './view.js';
import { projectFiles, saved, cap, idb } from './store.js';
import { createEngine } from './engine.js';
import { createAgent } from './agent.js';
import { REPORTS } from './reports.js';

export function mountKor(root, { onsales = () => {}, shown = () => true } = {}) {
const $ = (id) => root.getElementById(id), frame = $('kor'), log = $('log'), box = $('ask-text');
const mem = new Map();       // name -> bytes of every file in the working folder
const health = { kind: 'health', at: Date.now(), browser: navigator.userAgent, steps: [] }, t0 = Date.now(), mark = (what, more) => { health.steps.push({ s: Math.round((Date.now() - t0) / 100) / 10, what, ...more }); health.steps.splice(0, health.steps.length - 60); };
const project = projectFiles({ onwait: (s) => { if (!up || busy) status(`Loading the sales data. Next file in ${s} s.`); } });
let engine, agent, sample, keep, chats = [], chat = { id: 'chat-' + Date.now().toString(36), title: '', turns: [] }, busy = null, edits = [], notes = [], pics = [], open = null, books = {}, cur = null, run = null, up = false, begun = null, loading = false;
const status = (t, bad) => { $('status').textContent = t || ''; $('status').className = bad ? 'bad' : ''; };
const size = (n) => n > 1e6 ? (n / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1e3)) + ' KB';
const END = () => log.scrollHeight - log.scrollTop - log.clientHeight < 140, down = () => { log.scrollTop = log.scrollHeight; };

// ---------- files beside the chat
const isBook = (n) => /\.(xlsx|xlsm)$/i.test(n), isDeck = (n) => /\.pptx$/i.test(n), persist = () => idb.set('files', chat.id, [...mem].filter(([, b]) => b.length < 60e6).map(([name, bytes]) => ({ name, bytes })));
async function pull(names) { for (const n of names) mem.set(n, await engine.get({ name: n })); persist(); }
async function show(name, sheet) {
  open = name; $('side').hidden = false; frame.classList.add('two'); tabs(); const pane = $('pane');
  try {
    if (isBook(name) && mem.get(name)?.length < 25e6) {
      const b = await engine.book({ name }); const info = compute(b), was = books[name], ch = diffBooks(was, b); books[name] = b; const vis = b.filter((s) => s.state === 'visible'), first = vis.find((s) => ch[s.name]?.size) || vis[0], at = vis.find((s) => s.name === (sheet || cur)) || first; cur = at?.name;
      const pick = h('div', { class: 'sheets', role: 'tablist' }, vis.map((s) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(s === at), onclick: () => { cur = s.name; draw(s); [...pick.children].forEach((x) => x.setAttribute('aria-selected', String(x.textContent === s.name))); } }, s.name))), hold = h('div');
      const draw = (s) => hold.replaceChildren(grid(s, ch[s.name], (sh, ref, text) => typed(name, sh, ref, text))); if (at) draw(at); if (open === name) pane.replaceChildren(pick, hold);
      return { formulas: info.formulas, formula_errors: info.errors.slice(0, 12), ...(info.unknown.length ? { not_shown_here: `The page cannot calculate ${info.unknown.join(', ')}. Excel will. Check those results in Python.` } : {}), ...(info.formulas ? { calculated: Object.fromEntries(b.flatMap((s) => Object.entries(s.cells).filter(([k, c]) => c.f && ch[s.name]?.has(k) || c.f && !was).slice(0, 25).map(([k, c]) => [`${s.name}!${k}`, c.r])).slice(0, 40)) } : {}), ...(b.some((s) => s.drawings) ? { note: 'This workbook holds charts or images. openpyxl can lose some of them when it saves: tell the person to compare with the original.' } : {}) };
    }
    if (isDeck(name)) { const d = await engine.deck({ name }); if (open === name) pane.replaceChildren(slides(d)); return {}; }
    if (/\.(csv|txt|md|json|tsv)$/i.test(name)) { const t = new TextDecoder().decode(mem.get(name).slice(0, 60000)); if (open === name) pane.replaceChildren(h('pre', {}, t)); return {}; }
    if (/\.(png|jpe?g|gif|webp)$/i.test(name)) { pane.replaceChildren(h('img', { src: URL.createObjectURL(new Blob([mem.get(name)])), alt: name })); return {}; }
    pane.replaceChildren(h('p', { class: 'note' }, `${name}, ${size(mem.get(name)?.length || 0)}. No preview for this kind of file, but KOR can read it and you can download it.`));
  } catch (e) { pane.replaceChildren(h('p', { class: 'note' }, `The preview failed (${e.message.split('\n').pop()}). The file itself can still be downloaded.`)); return { preview_error: e.message.slice(-300) }; }
  return {};
}
function tabs() { $('files').replaceChildren(...[...mem.keys()].map((n) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(n === open), title: n, onclick: () => show(n) }, n))); $('side').hidden = !mem.size; frame.classList.toggle('two', mem.size > 0); $('undo').hidden = !(isBook(open || '') || isDeck(open || '')); }
async function typed(name, sheet, ref, text) { try { await engine.cell({ name, sheet, ref, text }); edits.push(`${name}, sheet ${sheet}, ${ref} = ${text}`); await pull([name]); await show(name, sheet); status(''); } catch (e) { status(busy ? 'KOR is working on the file. Try again when it has finished.' : 'That cell could not be changed: ' + e.message.split('\n').pop(), true); } }
$('undo').onclick = async () => { if (busy) return; const ok = await engine.undo({ name: open }); if (!ok) { status('Nothing to undo for this file.'); return; } edits.push(`The person undid the last change to ${open}`); await pull([open]); await show(open); };
$('save').onclick = async () => { const d = await cap('downloads', 8000); if (!d) { status('Downloads are not available in this view. Open the page in a browser on claude.ai.', true); return; } try { await d.save({ filename: open, data: new Blob([mem.get(open)]) }); } catch (e) { if (e.code !== 'declined') status('The download did not go through: ' + (e.message || e.code), true); } };
$('back').onclick = () => frame.classList.toggle('chat');

async function take(list) {
  for (const f of list) {
    if (/^image\//.test(f.type) && !/svg/.test(f.type)) { pics.push(f); chips(); continue; }
    if (/\.xlsx$/i.test(f.name) && f.size > 1e6 && await looksLikeTill(f)) { await loadTill(f); continue; }
    if (f.size > 120e6) { status(`${f.name} is ${size(f.size)}, too large to open here. Only Power BI till extracts can be larger than 120 MB.`, true); continue; }
    status(`Opening ${f.name}`); const name = f.name.replace(/[\\/]/g, '_'); try { const bytes = new Uint8Array(await f.arrayBuffer()); mem.set(name, bytes); await engine.put({ name, bytes: bytes.slice() }); books[name] = undefined; edits.push(`The person added the file ${name}`); persist(); await show(name); status(''); } catch (e) { status(`${name} could not be opened: ${e.message}`, true); }
  }
}
// ---------- a new till extract: read here, added to the sales data, kept on this computer
const reader = () => new Worker(new URL('./till.js', import.meta.url), { type: 'module' });
const looksLikeTill = (f) => new Promise((ok) => { const w = reader(), end = (v) => { clearTimeout(t); w.terminate(); ok(v); }, t = setTimeout(() => end(false), 20000); w.onmessage = ({ data }) => end(!!data.till); w.onerror = () => end(false); w.postMessage({ look: f }); });
const why = (e) => { const l = String(e.message || e).trim().split('\n'), m = l.findLast((x) => /^(\w+\.)*\w*(Error|Exception): /.test(x)) || l.at(-1); return m.replace(/^(\w+\.)*\w*(Error|Exception): /, ''); };
async function loadTill(f) {
  if (busy || loading) { status('Wait until the current job is finished, then add the file again.', true); return; }
  loading = true; $('start').hidden = true; $('go').disabled = true; const note = h('p', {}, `Reading ${f.name}`), bar = h('i'), card = h('article', { class: 'a load' }, note, h('div', { class: 'meter' }, bar)); log.append(card); down(); let n = 0;
  const say = (t, share) => { note.textContent = t; if (share != null) bar.style.width = Math.round(share * 100) + '%'; };
  try {
    if (!up) { say('Loading the sales data first'); await begun; if (!up) throw new Error(health.error || 'The sales data could not be loaded'); }
    await engine.tillClear();
    await new Promise((ok, no) => { const w = reader(), end = (e) => { w.terminate(); e ? no(e) : ok(); };
      w.onerror = (e) => end(new Error(e.message || 'The file could not be read'));
      w.onmessage = async ({ data: m }) => { try { if (m.error) return end(new Error(m.error)); if (m.done) return end(); if (m.share != null) return say(`Reading ${f.name}: ${Math.round(m.share * 100)}%, ${m.lines.toLocaleString('en-GB')} ticket lines`, m.share * .8); await engine.tillChunk({ name: `till_${n++}.tsv`, bytes: m.bytes, cols: m.cols }, [m.bytes.buffer]); w.postMessage({ next: 1 }); } catch (e) { end(e); } };
      w.postMessage({ file: f }); });
    say('Adding the new days to the sales data', .85); const r = await engine.tillFinish(), day = (d) => new Date(d + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    if (!r.added) { card.replaceChildren(h('p', {}, r.why)); return; }
    say('Saving them on this computer', .95); const files = []; for (const p of r.files) files.push([p, await engine.grab({ path: p })]); let kept = ''; try { await project.adopt(r.manifest, files, r.weeks); } catch (e) { Object.assign((await project.info()).manifest, r.manifest); kept = e.message; }
    card.replaceChildren(h('p', {}, h('b', {}, `${day(r.from)} to ${day(r.to)} is loaded.`)), table(['', ''], [['Net sales, without gift cards', '€' + Math.round(r.net_ex_gc).toLocaleString('en-GB')], ['Tickets', r.tickets.toLocaleString('en-GB')], ['Stores, e-shop included', String(r.stores)], ['New loyalty cards', r.new_cards.toLocaleString('en-GB')]], { title: f.name, note: [r.days_kept_as_they_were.length ? `Left as they were, because the file holds fewer tickets than already loaded: ${r.days_kept_as_they_were.join(', ')}.` : '', r.weeks.length ? `Home and Sales now show ${r.weeks.map((w) => w.w).join(', ')}.` : 'Home and Sales change once a full week is loaded.', kept || 'Kept in this browser.'].filter(Boolean).join(' ') }));
    edits.push(`The person loaded the till file ${f.name}: the sales data now runs to ${r.manifest.to}`); mark('till file', { lines: n }); report(); ready(r.manifest); onsales();
  } catch (e) { card.replaceChildren(h('p', { class: 'bad' }, `${f.name} was not loaded: ${why(e)}`)); engine.tillClear().catch(() => {}); mark('till file failed', { why: String(e.message || e).slice(0, 200) }); report(); }
  finally { loading = false; $('go').disabled = false; down(); }
}
const chips = () => $('pics').replaceChildren(...pics.map((p, i) => h('button', { type: 'button', class: 'mini', onclick: () => { pics.splice(i, 1); chips(); } }, `${p.name || 'Image'}  ×`)));
$('attach').onclick = () => $('picker').click(); $('picker').onchange = (e) => { take([...e.target.files]); e.target.value = ''; };
addEventListener('dragover', (e) => { if (!shown()) return; e.preventDefault(); frame.classList.add('drop'); }); addEventListener('dragleave', (e) => { if (!e.relatedTarget) frame.classList.remove('drop'); });
addEventListener('drop', (e) => { if (!shown()) return; e.preventDefault(); frame.classList.remove('drop'); take([...e.dataTransfer.files]); });
box.addEventListener('paste', (e) => { const f = [...e.clipboardData.files]; if (f.length) { e.preventDefault(); take(f); } });

// ---------- one exchange
const block = (d) => d.show === 'chart' ? chart(d) : table(d.columns, d.rows, d);
function answer() {
  const steps = h('ol', { class: 'steps' }), how = h('details', { open: true }, h('summary', {}, 'Working'), steps), say = h('div', { class: 'text' }), out = h('div', { class: 'blocks' }), el = h('article', { class: 'a' }, say, out, how), blocks = [], trail = []; let cut = 0, all = '';
  return { el, blocks, trail,
    step(label, src) { cut = all.length; const res = h('pre', { hidden: true }), li = h('li', { class: 'on' }, h('button', { type: 'button', onclick: () => { res.hidden = !res.hidden; } }, label), res), t = { label, src, ok: null }; trail.push(t); const near = END(); steps.append(li); say.replaceChildren(); if (near) down(); const fin = (o, bad) => { li.className = bad ? 'bad' : 'ok'; t.ok = !bad; t.out = (o || '').slice(0, 1500); res.textContent = [src, o].filter(Boolean).join('\n\n— result —\n'); }; return { note: (m) => { li.firstChild.textContent = `${label} (${m})`; }, done: (o, bad) => { li.firstChild.textContent = label; fin(o, bad); }, fail: (m) => fin(m, true) }; },
    wait(t) { say.replaceChildren(...(t ? [h('p', { class: 'note' }, t)] : [])); },
    emit(d) { blocks.push(d); const near = END(); out.append(block(d)); if (near) down(); },
    stream(t, round) { if (round !== this.round) { this.round = round; cut = 0; } all = t; const near = END(); say.replaceChildren(...markdown(t.slice(cut).replace(/\n?\**CONTINUE\**\.?\s*$/, ''))); if (near) down(); },
    by: (m) => { how.hidden = false; how.firstChild.textContent = `${how.firstChild.textContent || 'How I got this'}, ${m.replace('claude-', 'Claude ').replace('opus-', 'Opus ').replace(/(\d)-(\d)/, '$1.$2')}`; },
    final: (t) => t.slice(cut), end(text, note) { say.replaceChildren(...markdown(text), ...(note ? [h('p', { class: 'note' }, note)] : [])); how.open = false; how.firstChild.textContent = trail.length ? `How I got this (${trail.length} step${trail.length > 1 ? 's' : ''})` : ''; how.hidden = !trail.length; if (text && !el.querySelector('.fix')) el.append(h('button', { type: 'button', class: 'mini fix', onclick: () => { box.value = 'Correction: '; grow(); box.focus(); } }, 'Correct KOR')); } };
}
function old(t) { if (t.role === 'user') return h('article', { class: 'q' }, t.text); const a = answer(); (t.trail || []).forEach((s) => { const x = a.step(s.label, s.src); s.ok === false ? x.fail(s.out) : x.done(s.out); }); (t.blocks || []).forEach((b) => a.emit(b)); a.end(t.text); return a.el; }
const WHY = { no_claude: 'Claude is not available in this view. Open the tool on claude.ai with your own account.', not_granted: 'You did not allow this page to use Claude. Reload the page and choose Allow.', sampling_disabled: 'Claude is not available for this account.', rate_limited: 'Your Claude usage limit was reached, or there were too many requests at once. Wait a little, then send it again.', session_expired: 'Your Claude session has expired. Sign in again and reload.', refused: 'Claude declined this request. Try wording it another way.', upstream_error: 'The connection to Claude dropped. Send it again: the work done so far is kept.', prompt_too_large: 'This chat has become too long. Start a new one.' };
async function send(q) {
  q = q.trim(); if (busy || loading || (!q && !pics.length)) return false;
  let ok = false; const ctl = new AbortController(), images = pics; pics = []; chips(); busy = ctl; box.value = ''; grow(); $('go').textContent = 'Stop'; $('start').hidden = true; status('');
  const a = answer(); run = a; log.append(h('article', { class: 'q' }, q || 'See the image', images.length ? h('p', { class: 'note' }, `${images.length} image${images.length > 1 ? 's' : ''} attached`) : null), a.el); down();
  const context = [mem.size ? `[Files in the working folder: ${[...mem].map(([n, b]) => `${n} (${size(b.length)})`).join(', ')}. Open on the person's screen: ${open || 'none'}]` : '', edits.length ? `[Since your last message: ${edits.slice(-40).join('; ')}]` : '', images.length ? '[The attached images are part of this message]' : ''].filter(Boolean).join('\n'); const sentEdits = edits; edits = [];
  const past = chat.turns.map((t) => ({ role: t.role, text: t.text })); chat.turns.push({ role: 'user', text: q || '(image)' }); chat.title ||= (q || 'Image').slice(0, 60);
  try {
    if (!up) { a.wait('Loading the sales data. Your question runs as soon as it is here.'); await Promise.race([begun, new Promise((_, no) => ctl.signal.addEventListener('abort', () => no({ code: 'cancelled' })))]); a.wait(''); if (!up) throw { code: 'no_data', message: health.error }; status(''); }
    if (!sample) throw { code: 'no_claude' };
    const r = await agent.ask({ sample, turns: past, message: q || 'Look at the attached image and do what it calls for.', context, notes, images, tier: $('depth').value, signal: ctl.signal, onText: (t, n) => a.stream(t, n) });
    health.model = r.model || 'not reported'; a.end(r.text, r.truncated ? 'The answer was cut short. Ask for the rest.' : ''); if (r.model) a.by(r.model); chat.turns.push({ role: 'assistant', text: r.text, blocks: a.blocks, trail: a.trail }); ok = true;
  } catch (e) {
    const code = e?.code, part = e?.text ? a.final(e.text) : ''; if (code === 'cancelled') a.end(part || 'Stopped.'); else { a.end(part, code === 'no_data' ? `Your sales data could not be loaded, so nothing was asked. ${e.message || ''} Press Send to try again.` : WHY[code] || 'Something went wrong: ' + (e?.message || code || e)); box.value = q; edits = sentEdits.concat(edits); }
    chat.turns.push({ role: 'assistant', text: part || '(stopped before an answer)', blocks: a.blocks, trail: a.trail, failed: String(code || e?.message || 'error').slice(0, 200) }); mark('failed answer', { why: String(code || '') + ' ' + String(e?.message || '').slice(0, 200) });
  } finally { busy = null; run = null; $('go').textContent = 'Send'; if (up) status(''); store(); mark('answer', { ok: a.trail.filter((t) => t.ok).length, failed: a.trail.filter((t) => t.ok === false).length }); report(); if (!up && health.error) begin(); }
  return ok;
}
const hooks = {
  step: (l, s) => run ? run.step(l, s) : { note() {}, done() {}, fail() {} }, finalText: (t) => run.final(t),
  async changed(names, quiet) { const here = new Set((await engine.list()).map((f) => f.name)); for (const n of [...mem.keys()]) if (!here.has(n)) mem.delete(n); await pull(names.filter((n) => here.has(n))); tabs(); if (quiet) return {}; const out = {}, main = names.filter((n) => isBook(n) || isDeck(n)); for (const n of main) { const r = await show(n); if (Object.keys(r).length) out[n] = r; } if (!main.length && names[0] && mem.has(names[0]) && !open) await show(names[0]); return Object.keys(out).length ? { workbook_check: out } : {}; },
  async stuck() { status('Restarting the analysis engine'); await engine.restart(); agent.log = [...agent.log, '# The session was restarted here: variables are gone, files are still there.']; status(''); },
  async remember(n) { notes = [...notes.filter((x) => x !== n), n].slice(-60); await keepNotes(); } };
const keepNotes = async () => { learned(); await keep.set('notes', { kind: 'notes', items: notes }); };

// ---------- what the person has taught, and the exam that checks it
function learned() {
  const add = h('input', { type: 'text', maxlength: 400, placeholder: 'Teach a rule: a definition, a format, a preference', 'aria-label': 'Teach KOR a rule' }), fail = () => status('This rule could not be saved. Try again.', true);
  $('learn').replaceChildren(...(notes.length ? [h('ul', {}, ...notes.map((n) => h('li', {}, h('span', {}, n), h('button', { type: 'button', class: 'mini', 'aria-label': 'Forget: ' + n, onclick: () => { notes = notes.filter((x) => x !== n); keepNotes().catch(fail); } }, 'Forget'))))] : []),
    h('form', { onsubmit: (e) => { e.preventDefault(); const t = add.value.trim(); if (t) hooks.remember(t).catch(fail); } }, add, h('button', { type: 'submit' }, 'Teach')));
}
const numbers = (t) => (t.replace(/(\d)[\s\u00a0\u202f,](?=\d{3}(?!\d))/g, '$1').replace(/[−–]/g, '-').match(/-?\d+(?:[.,]\d+)?/g) || []).map((x) => +x.replace(',', '.'));
/** An answer passes when its last line holds every expected figure, sign aside, within the margin given, and the text names what it has to name. */
function marked(q, text) {
  const line = text.match(/RESULT:([^\n]*)/i)?.[1], got = numbers(line || '');
  return !!line && (q.expect || []).every(([v, margin]) => got.some((g) => Math.abs(Math.abs(g) - Math.abs(v)) <= margin)) && (!q.say || new RegExp(q.say, 'i').test(text));
}
$('exam').onclick = async () => {
  if (busy || loading) return; await load(); $('start').hidden = true; const ctl = new AbortController(), rows = [], out = h('div', { class: 'blocks' }); busy = ctl; $('go').textContent = 'Stop'; let paper = [], stopped = '', seen = '';
  try {
    await begun; if (!up) throw new Error(health.error || 'The sales data is not loaded.'); if (!sample) throw new Error(WHY.no_claude);
    paper = JSON.parse(new TextDecoder().decode(await project.read('beauty-intel/employee/exam.json'))).questions;
    for (const q of paper) {
      const a = answer(); run = a; log.append(h('article', { class: 'q' }, `${rows.length + 1} of ${paper.length}: ${q.ask}`), a.el); down(); agent.log = [];
      const r = await agent.ask({ sample, turns: [], message: `${q.ask}\n\nThis is an exam question: answer in two sentences at most and make no file. End with a line that starts with RESULT: and holds only the figures asked for, separated by semicolons. Write RESULT: none when the data cannot answer.`, context: '', notes, tier: $('depth').value, signal: ctl.signal, onText: (t, n) => a.stream(t, n) });
      seen = r.model; a.end(r.text); rows.push({ name: q.name, ok: marked(q, r.text), right: q.right, got: (r.text.match(/RESULT:([^\n]*)/i)?.[1] || 'no result line').trim().slice(0, 120) });
    }
  } catch (e) { stopped = e?.code === 'cancelled' ? 'Stopped.' : WHY[e?.code] || e?.message || String(e?.code || e); }
  finally { busy = null; run = null; agent.log = []; $('go').textContent = 'Send'; }
  const good = rows.filter((x) => x.ok).length; log.append(out); if (rows.length) { out.append(table(['Question', 'Right answer', 'KOR', 'Mark'], rows.map((x) => [x.name, x.right, x.got, x.ok ? 'Right' : 'Wrong']), { title: `Exam: ${good} of ${rows.length} right` })); marks = { kind: 'exam', at: Date.now(), of: paper.length, model: seen, rows }; keep.set('exam', marks).catch(() => {}); score(); }
  if (stopped) out.append(h('p', { class: 'bad' }, stopped)); down();
};
/** The blind test: open questions that Claude already answered in the project chat. KOR answers the same ones out of sight, then both answers are shown in a random order without names, and the person picks. */
$('blind').onclick = async () => {
  if (busy || loading) return; await load(); $('start').hidden = true;
  const ctl = new AbortController(), picks = [], end = h('div', { class: 'blocks' }), wait = h('p', { class: 'note' }); let paper = [], done = false, model = '', stopped = ''; busy = ctl; $('go').textContent = 'Stop';
  log.append(h('p', {}, 'Both answers to each question come from the same data. One is from KOR, one from Claude in the project chat. Pick the one you would use.'), wait, end); down();
  const total = () => {
    if (!done || !picks.length || picks.some((p) => !p.pick)) return; const n = (w) => picks.filter((p) => p.pick === w).length;
    end.append(table(['Question', 'You picked'], picks.map((p) => [p.name, p.pick === 'same' ? 'Same' : p.pick]), { title: `KOR ${n('KOR')}, Claude ${n('Claude')}, same ${n('same')}` })); down();
    keep.set('blind', JSON.parse(JSON.stringify({ kind: 'blind', at: Date.now(), model, picks }))).catch(() => {});
  };
  const pair = (q, mine, i) => {
    const row = { name: q.name, pick: null, kor: { text: mine.text, blocks: mine.blocks.map((b) => b.rows ? { ...b, rows: b.rows.slice(0, 30) } : b) } }, two = [['KOR', mine], ['Claude', q]]; if (Math.random() < .5) two.reverse(); picks.push(row);
    const names = two.map((t) => t[0]), cards = two.map(([, x], l) => { const a = answer(); x.blocks.forEach((b) => a.emit(b)); a.end(x.text); a.el.querySelector('.fix')?.remove(); return h('div', { class: 'side' }, h('h3', {}, `Answer ${'AB'[l]}`), a.el); }), vote = h('div', { class: 'vote' });
    const pick = (w) => { if (row.pick) return; row.pick = w; vote.replaceChildren(h('b', {}, w === 'same' ? 'Same' : `You picked ${w}`), ` A was ${names[0]}, B was ${names[1]}.`); total(); };
    for (const [t, w] of [['A is better', names[0]], ['B is better', names[1]], ['Same', 'same']]) vote.append(h('button', { type: 'button', onclick: () => pick(w) }, t));
    wait.before(h('article', { class: 'q' }, `${i + 1} of ${paper.length}: ${q.ask}`), h('div', { class: 'pair' }, ...cards), vote);
  };
  try {
    await begun; if (!up) throw new Error(health.error || 'The sales data is not loaded.'); if (!sample) throw new Error(WHY.no_claude);
    paper = JSON.parse(new TextDecoder().decode(await project.read('beauty-intel/employee/blind.json'))).questions;
    for (const [i, q] of paper.entries()) {
      wait.textContent = `KOR is working on question ${i + 1} of ${paper.length}. Each one can take a few minutes.`; const a = answer(); run = a; agent.log = [];
      const r = await agent.ask({ sample, turns: [], message: `${q.ask}\n\nAnswer here in the chat, make no file.`, context: '', notes, tier: 'complex', signal: ctl.signal, onText: (t, n) => a.stream(t, n) });
      a.end(r.text); model = r.model; pair(q, { text: r.text, blocks: a.blocks }, i);
    }
  } catch (e) { stopped = e?.code === 'cancelled' ? 'Stopped.' : WHY[e?.code] || e?.message || String(e?.code || e); }
  finally { busy = null; run = null; agent.log = []; $('go').textContent = 'Send'; done = true; wait.textContent = stopped || 'KOR has answered every question. Your score appears here once you have picked an answer for each.'; total(); }
};
let marks = null;
function score() { $('score').textContent = marks ? `Last exam: ${marks.rows.filter((x) => x.ok).length} of ${marks.rows.length} right, ${new Date(marks.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}.` : 'The exam asks KOR questions whose answers are known, and marks them. It uses your Claude plan.'; }

// ---------- chats
async function store() { const lite = chat.turns.map((t, i) => i < chat.turns.length - 12 ? { role: t.role, text: t.text } : { ...t, ...(t.blocks ? { blocks: t.blocks.map((b) => b.rows ? { ...b, rows: b.rows.slice(0, 60) } : b), trail: t.trail.map((s) => ({ label: s.label, src: (s.src || '').slice(0, 2500), out: (s.out || '').slice(0, 800), ok: s.ok })) } : {}) }); let d = { kind: 'chat', title: chat.title, turns: lite, log: agent.log.slice(-8), at: Date.now() }; if (JSON.stringify(d).length > 180000) d = { ...d, turns: chat.turns.slice(-60).map((t) => ({ role: t.role, text: t.text.slice(0, 6000) })) }; try { await keep.set(chat.id, JSON.parse(JSON.stringify(d))); } catch { status('This chat could not be saved. It stays here until you close the page.', true); } chats = [{ id: chat.id, ...d }, ...chats.filter((c) => c.id !== chat.id)]; picker(); }
function picker() { $('recent').replaceChildren(...(chats.length ? [h('h3', {}, 'Recent requests'), ...chats.slice(0, 5).map((c) => h('button', { type: 'button', onclick: () => load(c) }, h('span', {}, c.title || 'Chat'), h('small', {}, new Date(c.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }))))] : [])); $('chats').replaceChildren(h('option', { value: '' }, 'New chat'), ...chats.map((c) => h('option', { value: c.id }, c.title || 'Chat'))); $('chats').value = chat.turns.length ? chat.id : ''; $('forget').hidden = !chat.turns.length; }
async function load(c) {
  if (busy) { picker(); return; } chat = c ? { id: c.id, title: c.title, turns: structuredClone(c.turns) } : { id: 'chat-' + Date.now().toString(36), title: '', turns: [] }; agent.log = c?.log ? [...c.log, '# The page was reopened here: variables are gone, files are still there.'] : [];
  for (const n of mem.keys()) engine.drop({ name: n }).catch(() => {}); mem.clear(); open = null; books = {}; edits = []; $('pane').replaceChildren(); log.replaceChildren(...chat.turns.map(old)); $('start').hidden = chat.turns.length > 0; tabs(); picker(); down();
  if (c) for (const f of await idb.get('files', c.id) || []) { mem.set(f.name, f.bytes); engine.put({ name: f.name, bytes: f.bytes.slice() }).catch(() => {}); } if (mem.size) show([...mem.keys()].pop());
}
$('chats').onchange = (e) => load(chats.find((c) => c.id === e.target.value));
$('forget').onclick = async () => { const b = $('forget'); if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Really delete?'; setTimeout(() => { b.dataset.sure = ''; b.textContent = 'Delete chat'; }, 3000); return; } b.dataset.sure = ''; b.textContent = 'Delete chat'; await keep.del(chat.id).catch(() => {}); idb.del('files', chat.id); chats = chats.filter((c) => c.id !== chat.id); load(); };
const grow = () => { box.style.height = 'auto'; box.style.height = Math.min(220, box.scrollHeight) + 'px'; };
box.addEventListener('input', grow); box.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(box.value); } });
$('form').addEventListener('submit', (e) => { e.preventDefault(); busy ? busy.abort() : send(box.value); });
$('reports').append(...REPORTS.map((r) => h('button', { type: 'button', onclick: () => { box.value = r.ask; grow(); box.focus(); box.setSelectionRange(0, 0); box.scrollTop = 0; } }, h('b', {}, r.name), h('span', {}, r.gives))));

// ---------- starting up
/** What happened at start, kept with the person's own chats, so a problem can be traced. No sales figures in it. */
const report = () => keep?.set('health', JSON.parse(JSON.stringify({ ...health, files: project.stats, restarts: engine.restarts, here }))).catch(() => {});
let here = 0;
const ready = (m) => { const f = (d) => new Date(d + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); $('upto').textContent = 'Sales to ' + f(m.to); if (!busy) status(sample ? `Ready. Every ticket from ${f(m.from)} to ${f(m.to)}.` : WHY.no_claude, !sample); };
/** Starts everything and proves it with a real query. Can be called again after a failure. */
function begin() {
  return begun = (async () => {
    delete health.error; $('again').hidden = true;
    try {
      status('Loading the sales data…'); const m = await agent.prepare(); mark('files open'); await engine.ensure(); mark('engine started');
      const r = JSON.parse(await engine.run({ code: `print(int((await sql("select count(*) as n from daily_store where d between date '${m.to}' and date '${m.to}' and net > 0")).n[0]))` })); if (r.error || !(+r.output > 0)) throw new Error('The test query did not answer. ' + (r.error || '').slice(-200)); mark('test query', { stores: +r.output });
      up = true; ready(m); preload(m);
    } catch (e) { health.error = String(e?.message || e).slice(0, 600); mark('failed'); status('The sales data could not be loaded. ' + health.error, true); $('again').hidden = false; }
    report();
  })();
}
$('again').onclick = () => begin();
/** Four real requests in a new chat, one after the other, with a plain verdict. The outcome goes into the start log. */
const TEST = [
  ['Question', 'Why was December down on last year? Give me the main drivers with the figures.', () => true],
  ['Follow-up', 'And for Chanel alone, is it worse in stores or online?', () => true],
  ['PowerPoint', 'Put this in a 3-slide PowerPoint for my manager.', () => [...mem.keys()].some(isDeck)],
  ['Excel', 'Make an Excel with every store, December this year against last year, then add a column that ranks the stores by lost euros.', () => [...mem.keys()].some(isBook)]];
$('test').onclick = async () => {
  if (busy) return; await load(); const out = [];
  for (const [name, q, made] of TEST) { const n = chat.turns.length; await send(q); const t = chat.turns[n + 1], ok = !!t && (t.trail || []).some((x) => x.ok) && !t.failed && made(); out.push({ name, ok, steps: t?.trail?.length || 0, why: t?.failed || null }); health.test = out; report(); if (t?.failed === 'cancelled') break; }
  const good = out.filter((x) => x.ok).length; log.append(h('p', { class: 'note' }, `Test finished: ${good} of ${TEST.length} worked. ` + out.map((x) => `${x.name}: ${x.ok ? 'worked' : 'failed'}`).join('. ') + '.')); down();
};
/** Brings the sales files onto this computer in the background, newest and same season last year first, so later questions need no download. */
async function preload(m) {
  const last = m.to.slice(0, 7), q = `${last.slice(0, 4)}-Q${Math.ceil(+last.slice(5) / 3)}`, lastYear = (p) => (+p.slice(0, 4) - 1) + p.slice(4), first = [`lines/${last}`, `lines/${lastYear(last)}`, `tickets/${q}`, `tickets/${lastYear(q)}`, `ticket_promos/${q}`, `ticket_promos/${lastYear(q)}`];
  const all = [...new Set([...first, ...['lines', 'tickets', 'ticket_promos'].flatMap((k) => m[k].map((p) => `${k}/${p}`)).sort((a, b) => b.split('/')[1] < a.split('/')[1] ? -1 : 1)])];
  for (const p of all) { try { await project.store(p + '.parquet', false); here++; } catch (e) { mark('background stopped', { why: String(e.message).slice(0, 200) }); break; } if (here === first.length) { mark('December files here'); report(); } }
  mark('background done', { files: here }); report();
}
const started = (async () => {
  engine = createEngine({ readStore: project.store, readProject: project.read, readRuntime: project.runtime, getInfo: project.info, getFiles: () => [...mem].map(([name, b]) => ({ name, bytes: b })), onProgress: (t) => { if (!up) status(t + '…'); }, onEmit: (d) => run?.emit(d) });
  let mb = 0; project.onload = (n) => { mb += n / 1e6; if (!up) status(`Loading the sales data, ${Math.round(mb)} MB so far…`); };
  let opened; begun = new Promise((ok) => { opened = ok; });
  const [sm, mcp, k] = await Promise.all([cap('sample'), cap('mcp', 15000), saved()]); sample = sm; keep = k; agent = createAgent({ engine, project, mcp, hooks });
  try { const all = await keep.all(); notes = all.find((d) => d.kind === 'notes')?.items || []; marks = all.find((d) => d.kind === 'exam') || null; chats = all.filter((d) => d.kind === 'chat').sort((a, b) => b.at - a.at); } catch { /* first visit */ }
  learned(); score(); if (!busy) load(); else picker(); begin().then(opened);
})();
return {
  /** A request typed somewhere else in the tool. It starts a new chat unless one is running. */
  async ask(q) { await started; if (busy || loading) { box.value = q; grow(); status('The current job has to finish first. Then press Send.'); return false; } await load(); return send(q); },
  get draft() { return box.value; }, set draft(v) { box.value = v || ''; grow(); }, focus: () => box.focus(), busy: () => !!busy || loading };
}
