/* ScholarSeek AI assistant: a floating chat for simple questions, with a button to reach a live consultant.
   Include with <script src="assistant.js"></script>; it only appears for logged-in students. */
(function () {
  const CSS = `
.sa{--blue:#2563EB;--blue-dark:#1d4ed8;--blue-light:#E8F0FE;--ink:#0B1220;--muted:#6B7280;--border:#E6EAF2;font-family:'Inter',sans-serif;color:var(--ink)}
.sa-fab{position:fixed;right:22px;bottom:22px;z-index:120;display:flex;align-items:center;gap:8px;padding:13px 20px;border:none;border-radius:50px;background:var(--blue);color:#fff;font:inherit;font-size:.9rem;font-weight:700;cursor:pointer;box-shadow:0 14px 34px rgba(37,99,235,.4)}
.sa-fab:hover{background:var(--blue-dark)}
.sa-panel{position:fixed;right:22px;bottom:22px;z-index:121;width:370px;max-width:calc(100vw - 28px);height:540px;max-height:calc(100vh - 44px);display:flex;flex-direction:column;background:#fff;border:1px solid var(--border);border-radius:22px;box-shadow:0 26px 70px rgba(15,23,42,.28);overflow:hidden}
.sa [hidden]{display:none!important}
.sa-head{display:flex;align-items:center;justify-content:space-between;padding:14px 18px;background:linear-gradient(120deg,#0B1220,#1e3a8a 60%,#2563EB);color:#fff}
.sa-head b{font-size:.98rem}.sa-head small{display:block;opacity:.75;font-size:.72rem;margin-top:1px}
.sa-x{border:none;background:none;color:#fff;font-size:1.5rem;line-height:1;cursor:pointer}
.sa-msgs{flex:1;overflow-y:auto;padding:16px;display:flex;flex-direction:column;gap:8px;background:#FAFBFE}
.sa-m{max-width:86%;padding:9px 13px;border-radius:16px;font-size:.88rem;line-height:1.45;white-space:pre-wrap;word-break:break-word}
.sa-m.me{align-self:flex-end;background:var(--blue);color:#fff;border-bottom-right-radius:5px}
.sa-m.bot{align-self:flex-start;background:#fff;border:1px solid var(--border);border-bottom-left-radius:5px}
.sa-m.note{align-self:center;background:none;color:var(--muted);font-size:.78rem;text-align:center}
.sa-hand{padding:10px 14px;border-top:1px solid var(--border);background:#fff}
.sa-hand.hot{background:#FFF8E6}
.sa-hand button{width:100%;padding:10px;border:1.5px solid var(--blue);border-radius:50px;background:#fff;color:var(--blue-dark);font:inherit;font-size:.84rem;font-weight:700;cursor:pointer}
.sa-hand button:hover{background:var(--blue-light)}
.sa-hand label{display:flex;gap:7px;margin-top:7px;color:var(--muted);font-size:.74rem;line-height:1.35}
.sa-form{display:flex;gap:8px;padding:10px 14px 14px;border-top:1px solid var(--border)}
.sa-form input{flex:1;padding:11px 14px;border:1.5px solid transparent;border-radius:50px;background:#EEF1F8;font:inherit;font-size:.88rem;outline:none}
.sa-form input:focus{background:#fff;border-color:var(--blue)}
.sa-form button{padding:0 18px;border:none;border-radius:50px;background:var(--blue);color:#fff;font:inherit;font-weight:700;cursor:pointer}
.sa-form button:disabled{opacity:.55}`;

  function el(tag, props, ...kids) {
    const e = document.createElement(tag);
    Object.assign(e, props || {});
    kids.flat().forEach((k) => e.append(k));
    return e;
  }
  const post = async (path, body) => {
    try {
      const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      return await r.json();
    } catch (e) { return {}; }
  };

  async function start() {
    let me = {};
    try { me = await (await fetch('/api/me')).json(); } catch (e) { return; }
    if (!me.loggedIn || me.user.role !== 'student') return;

    document.head.append(el('style', { textContent: CSS }));
    const host = el('div', { className: 'sa' });
    const fab = el('button', { type: 'button', className: 'sa-fab', textContent: '💬 Ask AI' });
    const msgs = el('div', { className: 'sa-msgs' });
    const input = el('input', { type: 'text', placeholder: 'Ask a simple question…', maxLength: 500 });
    const send = el('button', { type: 'button', textContent: 'Send' });
    const share = el('input', { type: 'checkbox' });
    const human = el('button', { type: 'button', textContent: 'Talk to a live consultant' });
    const hand = el('div', { className: 'sa-hand' }, human, el('label', {}, share, 'Share my preferences with the consultant'));
    const close = el('button', { type: 'button', className: 'sa-x', textContent: '×', ariaLabel: 'Close' });
    const panel = el('div', { className: 'sa-panel', hidden: true },
      el('div', { className: 'sa-head' }, el('div', {}, el('b', { textContent: 'ScholarSeek Assistant' }), el('small', { textContent: 'AI answers simple questions. Need more? Talk to a consultant.' })), close),
      msgs, hand, el('div', { className: 'sa-form' }, input, send));
    host.append(fab, panel);
    document.body.append(host);

    let history = [];
    try { history = JSON.parse(sessionStorage.getItem('sa-history') || '[]'); } catch (e) { history = []; }
    const add = (cls, text) => msgs.append(el('div', { className: 'sa-m ' + cls, textContent: text }));
    const remember = () => { try { sessionStorage.setItem('sa-history', JSON.stringify(history.slice(-20))); } catch (e) { /* private mode */ } };
    function draw() {
      msgs.textContent = '';
      add('bot', 'Hi! I can answer simple questions about studying abroad and about using ScholarSeek. For personal advice, press "Talk to a live consultant".');
      history.forEach((m) => add(m.role === 'user' ? 'me' : 'bot', m.content));
      msgs.scrollTop = msgs.scrollHeight;
    }
    fab.onclick = () => { panel.hidden = false; fab.hidden = true; draw(); input.focus(); };
    close.onclick = () => { panel.hidden = true; fab.hidden = false; };

    let busy = false;
    async function ask() {
      const text = input.value.trim();
      if (!text || busy) return;
      busy = true; send.disabled = true; input.value = '';
      history.push({ role: 'user', content: text });
      add('me', text); add('note', 'Thinking…');
      const thinking = msgs.lastChild;
      const slow = setTimeout(() => { thinking.textContent = 'Still thinking… the AI service is a bit slow right now.'; }, 15000);
      msgs.scrollTop = msgs.scrollHeight;
      const r = await post('/api/bot/ask', { messages: history });
      clearTimeout(slow);
      thinking.remove();
      if (r.ok) { history.push({ role: 'assistant', content: r.answer }); add('bot', r.answer); hand.classList.toggle('hot', !!r.suggestConsultant); }
      else { history.pop(); add('note', r.error || 'Something went wrong. Please try again.'); }
      remember();
      msgs.scrollTop = msgs.scrollHeight;
      busy = false; send.disabled = false; input.focus();
    }
    send.onclick = ask;
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') ask(); });

    human.onclick = async () => {
      const lastQ = [...history].reverse().find((m) => m.role === 'user');
      const message = (lastQ ? 'I was chatting with the AI assistant. My question: ' + lastQ.content : 'I would like to talk to a consultant.').slice(0, 1000);
      human.disabled = true;
      const r = await post('/api/consult/start', { message, shareProfile: share.checked });
      human.disabled = false;
      if (!r.ok) { add('note', r.error || 'Could not start the chat.'); return; }
      location.href = 'chat.html?session=' + r.id;
    };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
