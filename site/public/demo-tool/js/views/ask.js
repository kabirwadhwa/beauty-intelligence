/* The request page. In the live tool the analyst answers here; on this public page a request shows one plain line. */
import { $, h, ASK, BRAND, NEEDS_LIVE, fdateY } from '../core.js';
import { sales } from '../data.js';
import { REPORTS } from '../ask/reports.js';

let send, ready;
const FRAME = `<link rel="stylesheet" href="js/ask/ask.css">
<div id="askbox">
<header>
  <h1></h1>
  <select id="chats" aria-label="Requests"><option value="">New request</option></select>
  <span id="upto"></span>
</header>
<main>
  <section id="talk">
    <div id="log" aria-live="polite"></div>
    <div id="start">
      <h2>What do you need?</h2>
      <p>Write it as you would to a colleague: a question, an analysis, a PowerPoint, an Excel, a contact list.</p>
      <h3>Regular reports</h3>
      <div id="reports"></div>
    </div>
    <p id="status" role="status"></p>
    <form id="form">
      <textarea id="ask-text" rows="1" placeholder="What do you need?" aria-label="Your request"></textarea>
      <div class="row">
        <button type="button" id="attach">Add file</button>
        <select id="depth" aria-label="How hard to think"><option value="complex">Thorough</option><option value="default">Faster</option></select>
        <button type="submit" id="go" class="main">Send</button>
      </div>
    </form>
  </section>
</main>
</div>`;   // fixed text only: nothing from data is ever put in as markup

export const init = () => ready || (ready = (async () => {
  const host = $('#ask-host'), root = host.shadowRoot || host.attachShadow({ mode: 'open' }); root.innerHTML = FRAME;
  const g = (id) => root.getElementById(id), box = g('ask-text'), asked = [];
  root.querySelector('h1').textContent = ASK;
  const grow = () => { box.style.height = 'auto'; box.style.height = Math.min(box.scrollHeight, 220) + 'px'; }, status = (t) => { g('status').textContent = t; };
  const show = (n) => { const q = asked[n]; g('start').hidden = q != null; g('chats').value = q == null ? '' : String(n); status(''); g('log').replaceChildren(...(q == null ? [] : [h('article', { class: 'q' }, q), h('article', { class: 'a' }, h('p', {}, NEEDS_LIVE))])); };
  send = (q) => { asked.push(q); g('chats').append(h('option', { value: asked.length - 1 }, q.length > 60 ? q.slice(0, 58) + '…' : q)); box.value = ''; grow(); show(asked.length - 1); return true; };
  g('reports').append(...REPORTS.map((r) => h('button', { type: 'button', onclick: () => { box.value = r.ask; grow(); box.focus(); box.setSelectionRange(0, 0); box.scrollTop = 0; } }, h('b', {}, r.name), h('span', {}, r.gives))));
  g('chats').addEventListener('change', (e) => show(e.target.value === '' ? null : +e.target.value));
  g('attach').addEventListener('click', () => status('Files are read by the live tool. Book a demo to try yours.'));
  g('form').addEventListener('submit', (e) => { e.preventDefault(); const q = box.value.trim(); if (q) send(q); else box.focus(); });
  box.addEventListener('input', grow); box.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); g('form').requestSubmit(); } });
  sales().then((S) => { g('upto').textContent = 'Sales to ' + fdateY(S.weeks[S.last].d1); }).catch(() => { });
})().catch((e) => { ready = null; throw e; }));
/** Sends a request from anywhere in the tool. */
export async function sendAsk(q) { location.hash = '#ask'; await init(); return send(q); }
