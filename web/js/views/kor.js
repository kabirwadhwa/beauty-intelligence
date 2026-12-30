/* Ask KOR: puts the analyst on the page. Its engine starts the first time the section is opened. */
import { $, h } from '../core.js';
import { reloadSales } from '../data.js';

let kor, ready;
const script = (src) => new Promise((ok, no) => { const s = h('script', { src, onload: ok, onerror: () => no(new Error(src + ' did not load')) }); document.head.append(s); });
const FRAME = `<link rel="stylesheet" href="js/kor/kor.css">
<div id="kor">
<header>
  <h1>Ask KOR</h1>
  <select id="chats" aria-label="Requests"><option value="">New request</option></select>
  <button type="button" id="forget" class="mini" hidden>Delete</button>
  <span id="upto"></span>
  <button type="button" id="back" class="mini">Chat / file</button>
</header>
<main>
  <section id="talk">
    <div id="log" aria-live="polite"></div>
    <div id="start">
      <h2>What do you need?</h2>
      <p>Write it as you would to a colleague: a question, an analysis, a PowerPoint, an Excel, a contact list. Drop files anywhere, a new till extract included.</p>
      <h3>Regular reports</h3>
      <div id="reports"></div>
      <div id="recent"></div>
      <h3>What KOR has learned</h3>
      <div id="learn"></div>
      <button type="button" id="test" class="mini">Check that KOR works: 4 test requests</button>
      <button type="button" id="exam" class="mini">Run the exam</button>
      <button type="button" id="blind" class="mini">KOR or Claude? Blind test</button>
      <p id="score" class="note"></p>
    </div>
    <p id="status" role="status">Starting…</p>
    <button type="button" id="again" class="mini" hidden>Try again</button>
    <form id="form">
      <div id="pics"></div>
      <textarea id="ask-text" rows="1" placeholder="What do you need?" aria-label="Your request"></textarea>
      <div class="row">
        <button type="button" id="attach">Add file</button><input type="file" id="picker" multiple hidden>
        <select id="depth" aria-label="How hard to think"><option value="complex">Thorough</option><option value="default">Faster</option></select>
        <button type="submit" id="go" class="main">Send</button>
      </div>
    </form>
  </section>
  <aside id="side" hidden>
    <div class="bar"><div id="files" role="tablist"></div><button type="button" id="undo" class="mini" hidden>Undo</button><button type="button" id="save" class="main">Download</button></div>
    <div id="pane"></div>
  </aside>
</main>
</div>`;   // fixed text only: nothing from data is ever put in as markup

export const init = () => ready || (ready = (async () => {
  await Promise.all([script('vendor/formula.min.js'), script('vendor/ssf.js')]);
  const { mountKor } = await import('../kor/app.js'), host = $('#kor-host'), root = host.shadowRoot || host.attachShadow({ mode: 'open' }); root.innerHTML = FRAME;
  kor = mountKor(root, { shown: () => !$('#v-kor').hidden, onsales: reloadSales });
  const hot = window.claude?.hot; hot?.snapshot?.(() => ({ draft: kor.draft })); hot?.ready?.((d) => { if (d?.draft) kor.draft = d.draft; });
})().catch((e) => { ready = null; throw e; }));
/** Sends a request from anywhere in the tool. Resolves to true once KOR has answered. */
export async function askKor(q) { location.hash = '#kor'; await init(); return kor.ask(q); }
