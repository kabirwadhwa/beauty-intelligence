/* Reads a Power BI till extract (.xlsx, up to several GB of XML once opened) piece by piece, without ever holding it in memory. */
export const NEED = ['GlobalTxnId', 'Card Number', 'MAGASIN_CODE', 'PRODUIT_ID_RETEK', 'PRODUIT_LIB', 'MARQUE_NOM', 'AXE_nom', 'CLASS_NAME', 'Quantity', 'Amount', 'PromotionFlag', 'Diffusion', 'DAY_DT', 'PROMO_ID', 'PROM_DESC', 'Code Marque Deps'];
const MORE = ['Fournisseur', 'PAHT', 'Heure'], CHUNK = 200000;
const CELL = /<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>(?:<f[^>]*>[^<]*<\/f>|<f[^>]*\/>)?(?:<v>([^<]*)<\/v>|<is>(.*?)<\/is>)?<\/c>)/g;
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const plain = (s) => s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e] ?? m).replace(/[\t\r\n]+/g, ' ').trim();
const texts = (xml) => plain([...xml.matchAll(/<t[^>]*>([^<]*)<\/t>/g)].map((m) => m[1]).join(''));

/** The files inside a zip, from its directory at the end. */
export async function entries(file) {
  const tail = file.slice(Math.max(0, file.size - 70000)), t = new DataView(await tail.arrayBuffer());
  let e = t.byteLength - 22; while (e >= 0 && t.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('This is not an Excel workbook');
  let size = t.getUint32(e + 12, true), at = t.getUint32(e + 16, true);
  if (at === 0xffffffff || size === 0xffffffff) {
    const L = e - 20; if (L < 0 || t.getUint32(L, true) !== 0x07064b50) throw new Error('This workbook cannot be read');
    const z = Number(t.getBigUint64(L + 8, true)), d = new DataView(await file.slice(z, z + 56).arrayBuffer()); size = Number(d.getBigUint64(40, true)); at = Number(d.getBigUint64(48, true));
  }
  const d = new DataView(await file.slice(at, at + size).arrayBuffer()), out = new Map(), dec = new TextDecoder();
  for (let p = 0; p + 46 <= d.byteLength && d.getUint32(p, true) === 0x02014b50;) {
    const nl = d.getUint16(p + 28, true), xl = d.getUint16(p + 30, true), cl = d.getUint16(p + 32, true), name = dec.decode(new Uint8Array(d.buffer, p + 46, nl));
    let comp = d.getUint32(p + 20, true), full = d.getUint32(p + 24, true), off = d.getUint32(p + 42, true);
    for (let q = p + 46 + nl, end = q + xl; q + 4 <= end;) {
      const id = d.getUint16(q, true), n = d.getUint16(q + 2, true);
      if (id === 1) { let k = q + 4; if (full === 0xffffffff) { full = Number(d.getBigUint64(k, true)); k += 8; } if (comp === 0xffffffff) { comp = Number(d.getBigUint64(k, true)); k += 8; } if (off === 0xffffffff) off = Number(d.getBigUint64(k, true)); }
      q += 4 + n;
    }
    out.set(name, { method: d.getUint16(p + 10, true), comp, full, off }); p += 46 + nl + xl + cl;
  }
  return out;
}
async function open(file, e) {
  const h = new DataView(await file.slice(e.off, e.off + 30).arrayBuffer()), at = e.off + 30 + h.getUint16(26, true) + h.getUint16(28, true), s = file.slice(at, at + e.comp).stream();
  return (e.method === 0 ? s : s.pipeThrough(new DecompressionStream('deflate-raw'))).pipeThrough(new TextDecoderStream());
}
async function whole(file, e) { let t = ''; const r = (await open(file, e)).getReader(); for (;;) { const { value, done } = await r.read(); if (done) return t; t += value; } }
/** Cuts a stream of XML at a closing tag, so that every piece holds complete elements. */
async function* pieces(file, e, tag, least = 4e6) {
  const r = (await open(file, e)).getReader(); let buf = '', seen = 0;
  try {
    for (;;) {
      const { value, done } = await r.read(); if (value) { buf += value; seen += value.length; }
      if (done) { if (buf) yield [buf, seen]; return; }
      if (buf.length > least) { const i = buf.lastIndexOf(tag); if (i >= 0) { yield [buf.slice(0, i + tag.length), seen]; buf = buf.slice(i + tag.length); } }
    }
  } finally { r.cancel().catch(() => {}); }
}
async function sheets(file, zip) {
  const attr = (x, n) => x.match(new RegExp(`(?:^|\\s)${n}="([^"]+)"`))?.[1], rel = Object.fromEntries([...(await whole(file, zip.get('xl/_rels/workbook.xml.rels'))).matchAll(/<Relationship [^>]*>/g)].map(([x]) => [attr(x, 'Id'), attr(x, 'Target')]));
  return [...(await whole(file, zip.get('xl/workbook.xml'))).matchAll(/<sheet [^>]*>/g)].map(([x]) => { const t = (rel[attr(x, 'r:id')] || '').replace(/^\/+/, ''); return zip.get(t.startsWith('xl/') ? t : 'xl/' + t); }).filter(Boolean);
}
function row(xml, S) { const o = {}; CELL.lastIndex = 0; let m; while ((m = CELL.exec(xml))) if (m[3] != null || m[4] != null) o[m[1]] = m[2].includes('t="s"') ? S(+m[3]) : m[4] != null ? texts(m[4]) : plain(m[3]); return o; }

/** Is this workbook a till extract? Looks at the first row only. */
export async function isTill(file) {
  try {
    const zip = await entries(file), tab = (await sheets(file, zip))[0], ss = zip.get('xl/sharedStrings.xml'); let head = '', S = [];
    for await (const [p] of pieces(file, tab, '</row>', 1)) { head = p.slice(0, p.indexOf('</row>')); break; }
    if (ss) for await (const [p] of pieces(file, ss, '</si>', 1)) { S = [...p.matchAll(/<si>(.*?)<\/si>/gs)].map((m) => texts(m[1])); break; }
    const names = Object.values(row(head, (i) => S[i])); return NEED.every((n) => names.includes(n));
  } catch { return false; }
}
/** onchunk(bytes, columns) is awaited, so a slow receiver slows the reading down. */
export async function readTill(file, onchunk, onprogress = () => {}) {
  const zip = await entries(file), tabs = await sheets(file, zip), ss = zip.get('xl/sharedStrings.xml'), S = [], get = (i) => S[i] ?? '', enc = new TextEncoder();
  if (ss) for await (const [p] of pieces(file, ss, '</si>')) for (const m of p.matchAll(/<si>(.*?)<\/si>|<si\/>/gs)) S.push(m[1] ? texts(m[1]) : '');
  const all = tabs.reduce((a, t) => a + t.full, 0); let letters, cols, lines = [], total = 0, odd = 0, read = 0;
  const flush = async () => { if (!lines.length) return; const b = enc.encode(lines.join('\n') + '\n'); total += lines.length; lines = []; await onchunk(b, cols); };
  for (const tab of tabs) {
    let first = true, other = false;
    for await (const [p, seen] of pieces(file, tab, '</row>')) {
      for (let a = p.indexOf('<row'), b; a >= 0; a = p.indexOf('<row', b)) {
        b = p.indexOf('</row>', a); if (b < 0) break;
        const r = row(p.slice(a, b), get);
        if (first) {   // a long extract runs on over several sheets, with the header on the first only
          first = false;
          if (!letters) {
            const at = Object.fromEntries(Object.entries(r).map(([k, v]) => [v, k])), miss = NEED.filter((n) => !at[n]); if (miss.length) throw new Error('Columns missing in this file: ' + miss.join(', '));
            cols = [...NEED, ...MORE.filter((n) => at[n])]; letters = cols.map((n) => at[n]); continue;
          }
          if (r[letters[0]] === NEED[0]) continue;
          if (!r[letters[0]] || isNaN(+r[letters[0]])) { other = true; break; }
        }
        const id = r[letters[0]]; if (!id || isNaN(+id)) { if (Object.keys(r).length) odd++; continue; }
        lines.push(letters.map((l) => r[l] ?? '').join('\t')); if (lines.length >= CHUNK) await flush();
      }
      if (other) break;
      onprogress((read + seen) / all, total + lines.length);
    }
    read += tab.full;
  }
  await flush();
  if (odd > 10) throw new Error(`${odd} rows have no ticket number. Is the export complete?`);
  if (!total) throw new Error('No ticket lines were found');
  return { lines: total };
}
if (typeof WorkerGlobalScope !== 'undefined') {
  let go;
  self.onmessage = async ({ data }) => {
    if (data.next) { go?.(); return; }
    try {
      if (data.look) { self.postMessage({ till: await isTill(data.look) }); return; }
      const r = await readTill(data.file, (bytes, cols) => new Promise((ok) => { go = ok; self.postMessage({ bytes, cols }, [bytes.buffer]); }), (share, lines) => self.postMessage({ share, lines }));
      self.postMessage({ done: r });
    } catch (e) { self.postMessage({ error: String(e.message || e) }); }
  };
}
