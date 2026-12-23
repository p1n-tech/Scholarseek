/* ScholarSeek live chat pane (used by the student chat page and the consultant dashboard).
   const pane = ScholarChatPane.mount(host, { role: 'student' | 'consultant', onTaken, onGone, onUpdate });
   pane.open(sessionId); pane.close(); */
(function () {
  const DIALOG_CSS = `
.chd-overlay{position:fixed;inset:0;z-index:200;display:flex;align-items:center;justify-content:center;padding:24px;background:rgba(11,18,32,.5);backdrop-filter:blur(8px);font-family:'Inter',sans-serif}
.chd-card{--blue:#2563EB;--blue-dark:#1d4ed8;--ink:#0B1220;--muted:#6B7280;position:relative;width:100%;max-width:520px;max-height:calc(100vh - 48px);overflow-y:auto;padding:28px;background:#fff;border-radius:22px;box-shadow:0 28px 70px rgba(0,0,0,.3);color:var(--ink)}
.chd-x{position:absolute;top:14px;right:18px;border:none;background:none;font-size:1.7rem;line-height:1;cursor:pointer;color:var(--muted)}
.chd-head{display:flex;align-items:center;gap:14px;margin-bottom:16px;padding-right:24px}
.chd-av{flex:none;width:56px;height:56px;border-radius:50%;background:linear-gradient(135deg,#1e3a8a,#2563EB);color:#fff;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:1.4rem}
.chd-name{font-size:1.2rem;font-weight:800;letter-spacing:-.3px}
.chd-sub{color:var(--muted);font-size:.84rem;margin-top:2px}
.chd-pill{display:inline-block;margin-left:8px;padding:2px 10px;border-radius:50px;background:#D3F1DF;color:#15803D;font-size:.68rem;font-weight:700;vertical-align:middle}
.chd-pill.off{background:#EEF1F8;color:var(--muted)}
.chd-text{font-size:.92rem;line-height:1.55;margin-bottom:14px}
.chd-h{margin:16px 0 4px;font-size:.68rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}
.chd-row{display:flex;justify-content:space-between;gap:18px;padding:10px 0;border-bottom:1px solid #EEF1F7;font-size:.9rem}
.chd-row span:first-child{color:var(--muted);flex:none}
.chd-row span:last-child{text-align:right;font-weight:600}
.chd-note{padding:12px 14px;border-radius:12px;background:#F6F8FC;color:var(--muted);font-size:.86rem;line-height:1.5}
.chd-list{padding-left:18px;font-size:.9rem;line-height:1.6}
.chd-card a{color:var(--blue);font-weight:600}`;
  const CSS = `
.chat{--blue:#2563EB;--blue-dark:#1d4ed8;--blue-light:#E8F0FE;--ink:#0B1220;--muted:#6B7280;--border:#E6EAF2;display:flex;flex-direction:column;height:100%;min-height:420px;background:#fff;border:1px solid var(--border);border-radius:20px;overflow:hidden;font-family:'Inter',sans-serif;color:var(--ink);-webkit-font-smoothing:antialiased}
.chat [hidden]{display:none!important}
.ch-empty{margin:auto;padding:32px;text-align:center;color:var(--muted);font-size:.92rem;line-height:1.6}
.ch-body{display:flex;flex-direction:column;flex:1;min-height:0}
.ch-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:16px 20px;border-bottom:1px solid var(--border)}
.ch-link{display:block;border:none;background:none;padding:0;font-family:inherit;text-align:left;cursor:pointer}
.ch-link:hover:not(:disabled){text-decoration:underline}
.ch-link:disabled{cursor:default}
.ch-title{font-weight:800;font-size:1.02rem;letter-spacing:-.2px;color:var(--ink)}
.ch-sub{margin-top:3px;color:var(--blue-dark);font-size:.84rem;font-weight:600}
.ch-desc{margin-top:4px;color:var(--muted);font-size:.8rem}
.ch-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.ch-chips span{padding:3px 10px;border-radius:50px;background:var(--blue-light);color:var(--blue-dark);font-size:.72rem;font-weight:600}
.ch-end{flex:none;padding:7px 16px;border:1.5px solid var(--border);border-radius:50px;background:#fff;color:#DC2626;font:inherit;font-size:.8rem;font-weight:700;cursor:pointer}
.ch-end:hover{border-color:#DC2626;background:#FEF2F2}
.ch-notice{padding:10px 20px;background:#FFF8E6;color:#8A5A00;font-size:.84rem;border-bottom:1px solid #F5E6BD}
.ch-msgs{flex:1;min-height:0;overflow-y:auto;padding:18px 20px;display:flex;flex-direction:column;gap:8px;background:#FAFBFE}
.ch-msg{max-width:78%;padding:9px 13px;border-radius:16px;font-size:.92rem;line-height:1.45;white-space:pre-wrap;word-break:break-word}
.ch-msg small{display:block;margin-top:3px;font-size:.68rem;opacity:.65}
.ch-msg.mine{align-self:flex-end;background:var(--blue);color:#fff;border-bottom-right-radius:5px}
.ch-msg.theirs{align-self:flex-start;background:#fff;border:1px solid var(--border);border-bottom-left-radius:5px}
.ch-rate{padding:12px 20px;border-top:1px solid var(--border);text-align:center;font-size:.88rem;color:var(--muted)}
.ch-rate button{border:none;background:none;font-size:1.5rem;color:#D1D5DB;cursor:pointer}
.ch-rate button:hover,.ch-rate button.on{color:#F59E0B}
.ch-form{display:flex;gap:10px;padding:12px 16px;border-top:1px solid var(--border)}
.ch-form textarea{flex:1;resize:none;max-height:120px;padding:11px 14px;border:1.5px solid transparent;border-radius:14px;background:#EEF1F8;font:inherit;font-size:.92rem;outline:none}
.ch-form textarea:focus{background:#fff;border-color:var(--blue);box-shadow:0 0 0 4px rgba(37,99,235,.12)}
.ch-send{padding:0 22px;border:none;border-radius:50px;background:var(--blue);color:#fff;font:inherit;font-weight:700;font-size:.9rem;cursor:pointer}
.ch-send:hover{background:var(--blue-dark)}
.ch-send:disabled,.ch-form textarea:disabled{opacity:.55;cursor:default}
.ch-err{padding:0 20px 8px;color:#DC2626;font-size:.82rem;min-height:0}`;

  const money = (n) => (n == null || Number.isNaN(n) ? 'Not listed' : '$' + Math.round(n).toLocaleString('en-US'));   // null = fee not listed
  const FUNDING = { scholarship: 'Scholarships', self_funded: 'Self-funded', both: 'Scholarships + self-funded' };
  const INTERESTS = { exchange: 'Student exchange', credit_transfer: 'Credit transfer', double_degree: 'Double degree', start_over: 'Start over abroad' };
  const since = (iso) => new Date(iso).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  function el(tag, props, ...kids) {
    const e = document.createElement(tag);
    Object.assign(e, props || {});
    kids.flat().forEach((k) => e.append(k));
    return e;
  }
  async function api(path, opts) {
    const res = await fetch(path, opts);
    let data = {};
    try { data = await res.json(); } catch (e) { /* non-JSON */ }
    return { status: res.status, data };
  }
  const post = (path, body) => api(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => ({ status: 0, data: {} }));
  const clock = (iso) => new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const row = (k, v) => el('div', { className: 'chd-row' }, el('span', { textContent: k }), el('span', { textContent: v }));

  // generic popup with a blurred background (closes with x, Esc or a click outside)
  function dialog(content) {
    if (!document.getElementById('chd-style')) document.head.append(el('style', { id: 'chd-style', textContent: DIALOG_CSS }));
    const overlay = el('div', { className: 'chd-overlay' });
    const close = () => { overlay.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    const x = el('button', { type: 'button', className: 'chd-x', textContent: '×', ariaLabel: 'Close' });
    x.onclick = close;
    overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) close(); });
    overlay.append(el('div', { className: 'chd-card', role: 'dialog' }, x, content));
    document.addEventListener('keydown', onKey);
    document.body.append(overlay);
  }
  const header = (name, sub, extra) => el('div', { className: 'chd-head' }, el('div', { className: 'chd-av', textContent: (name || '?').charAt(0).toUpperCase() }),
    el('div', {}, el('div', { className: 'chd-name' }, name, extra || ''), el('div', { className: 'chd-sub', textContent: sub })));

  function studentCard(d) {
    const box = el('div', {}, header(d.name, d.since ? 'Student · member since ' + since(d.since) : 'Student'));
    const p = d.profile;
    if (!d.shared || !p) { box.append(el('div', { className: 'chd-note', textContent: 'This student chose not to share their preferences.' })); return box; }
    box.append(el('div', { className: 'chd-h', textContent: 'Preferences' }),
      row('Nationality', p.nationality), row('Applying for', p.target_level), row('Funding', FUNDING[p.funding] || p.funding),
      row('Destination', p.destination_countries.length ? p.destination_countries.join(', ') : 'Any country'),
      row('Enrolled in a university', p.currently_studying ? 'Yes' + (p.current_level ? ' (' + p.current_level + ')' : '') : 'No'));
    if (p.currently_studying && p.interests.length) box.append(row('Interested in', p.interests.map((i) => INTERESTS[i] || i).join(', ')));
    if (p.has_ielts !== undefined) {
      const cert = { verified: 'verified by admin', pending: 'waiting for admin review', rejected: 'rejected by admin' }[p.ielts_certificate] || 'no certificate uploaded';
      box.append(row('IELTS', p.has_ielts && p.ielts_score !== null ? p.ielts_score.toFixed(1) + ' (' + cert + ')' : 'No IELTS yet'));
      if (p.has_ielts && (p.ielts_certificate === 'verified' || p.ielts_certificate === 'pending') && d.sid && d.since)
        box.append(el('div', { className: 'chd-row' }, el('span', { textContent: 'Certificate' }),
          el('a', { href: '/api/consult/ielts-file?id=' + d.sid, target: '_blank', rel: 'noopener', textContent: 'Open ↗' })));
    }
    return box;
  }

  function consultantCard(d) {
    const box = el('div', {}, header(d.name, 'Consultant · since ' + since(d.since), el('span', { className: 'chd-pill' + (d.online ? '' : ' off'), textContent: d.online ? 'Online now' : 'Offline' })));
    if (d.description) box.append(el('p', { className: 'chd-text', textContent: d.description }));
    box.append(row('Rating', d.reviews ? d.rating.toFixed(1) + ' ★ (' + d.reviews + ' review' + (d.reviews === 1 ? '' : 's') + ')' : 'No ratings yet'),
      row('Consultations completed', String(d.completed)));
    return box;
  }

  function programCard(d) {
    const u = d.university, p = d.program;
    const box = el('div', {}, header(u.name, [u.city, u.country].filter(Boolean).join(', ') + (u.partner ? ' · Partner university' : '')));
    if (p) {
      box.append(el('div', { className: 'chd-h', textContent: 'Program' }), row('Program', p.major + ' (' + p.level + ')'),
        row('Tuition / year', money(p.tuition)), row('Living cost / month (approx.)', money(u.living / 12)), row('Total / year (approx.)', money(p.total)),
        row('Minimum GPA', p.minGpa !== null ? p.minGpa.toFixed(2) : 'Not specified'),
        row('Minimum IELTS', p.minIelts !== null ? p.minIelts.toFixed(1) : 'Not specified'));
    }
    if (u.description) box.append(el('div', { className: 'chd-h', textContent: 'About' }), el('p', { className: 'chd-text', textContent: u.description }));
    box.append(el('div', { className: 'chd-h', textContent: 'Scholarships' }));
    box.append(d.scholarships.length ? el('ul', { className: 'chd-list' }, d.scholarships.map((t) => el('li', { textContent: t }))) : el('div', { className: 'chd-note', textContent: 'None listed.' }));
    if (u.admissionNotes) box.append(el('div', { className: 'chd-h', textContent: 'Admission notes' }), el('p', { className: 'chd-text', textContent: u.admissionNotes }));
    box.append(row('Rating', u.reviewCount ? u.rating.toFixed(1) + ' / 5 (' + u.reviewCount + ' reviews)' : 'No reviews yet'));
    if (/^https?:\/\//i.test(u.website)) box.append(el('p', { className: 'chd-text', style: 'margin-top:14px' }, el('a', { href: u.website, target: '_blank', rel: 'noopener noreferrer', textContent: 'Official website ↗' })));
    return box;
  }

  function mount(host, opts) {
    opts = Object.assign({ role: 'student', interval: 2500, empty: 'Select a conversation.' }, opts);
    if (!document.getElementById('chat-style')) document.head.append(el('style', { id: 'chat-style', textContent: CSS }));
    host.classList.add('chat');
    host.textContent = '';

    const empty = el('div', { className: 'ch-empty', textContent: opts.empty });
    const title = el('button', { type: 'button', className: 'ch-link ch-title' }), sub = el('button', { type: 'button', className: 'ch-link ch-sub' });
    const desc = el('div', { className: 'ch-desc' }), chips = el('div', { className: 'ch-chips' });
    const endBtn = el('button', { type: 'button', className: 'ch-end', textContent: 'End chat', hidden: true });
    const notice = el('div', { className: 'ch-notice', hidden: true });
    const msgs = el('div', { className: 'ch-msgs' });
    const rate = el('div', { className: 'ch-rate', hidden: true });
    const err = el('div', { className: 'ch-err' });
    const input = el('textarea', { rows: 1, maxLength: 1000, placeholder: 'Type a message…' });
    const sendBtn = el('button', { type: 'button', className: 'ch-send', textContent: 'Send' });
    const form = el('div', { className: 'ch-form' }, input, sendBtn);
    const body = el('div', { className: 'ch-body', hidden: true },
      el('div', { className: 'ch-head' }, el('div', {}, title, sub, desc, chips), endBtn), notice, msgs, rate, err, form);
    host.append(empty, body);

    let sid = null, lastId = 0, timer = null, busy = false, meta = null;

    async function showCard(path, build, errorText) {
      if (sid === null) return;
      const { data } = await api(path).catch(() => ({ data: {} }));
      dialog(data.ok ? build({ ...data, sid }) : el('div', { className: 'chd-note', textContent: data.error || errorText }));
    }
    title.onclick = () => {
      if (!meta) return;
      const who = opts.role === 'student' ? 'consultant' : 'student';
      showCard('/api/consult/party?id=' + sid + '&who=' + who, who === 'student' ? studentCard : consultantCard, 'Profile not available.');
    };
    sub.onclick = () => { if (meta) showCard('/api/consult/program?id=' + sid, programCard, 'Program details are not available.'); };

    function stop() { clearInterval(timer); timer = null; }

    function noticeText(s) {
      if (opts.role === 'student') {
        if (s.status === 'pending') return s.online > 0 ? 'Waiting for a consultant to pick up your message…' : 'No consultant is online right now. Your message is saved and a consultant will reply as soon as one is available.';
        if (s.status === 'timeout') return 'No consultant replied in time. You can start a new consultation from a program page.';
        if (s.status === 'ended') return 'This consultation has ended.';
      } else {
        if (s.status === 'pending') return 'Preview only. Reply to take this chat. The first consultant to reply gets it.';
        if (s.status === 'ended' || s.status === 'timeout') return 'This chat has ended.';
      }
      return '';
    }

    function renderMeta(s) {
      meta = s;
      title.textContent = opts.role === 'student' ? (s.consultant ? s.consultant.name : 'Waiting for a consultant') : s.studentName;
      title.disabled = opts.role === 'student' && !s.consultant;
      title.title = title.disabled ? '' : 'View profile';
      sub.textContent = s.topic;
      sub.disabled = !s.hasProgram;
      sub.title = s.hasProgram ? 'View program details' : '';
      desc.textContent = opts.role === 'student' && s.consultant ? s.consultant.description : '';
      chips.textContent = '';
      if (s.profile) {
        const p = s.profile;
        [p.nationality, p.level, { scholarship: 'Scholarships', self_funded: 'Self-funded', both: 'Scholarships + self-funded' }[p.funding],
          p.destinations && p.destinations.length ? p.destinations.join(', ') : 'Any country', p.studying ? 'Currently studying' : 'Not studying']
          .filter(Boolean).forEach((t) => chips.append(el('span', { textContent: t })));
      }
      const n = noticeText(s);
      notice.textContent = n; notice.hidden = !n;
      endBtn.hidden = !s.canEnd;
      input.disabled = !s.canSend; sendBtn.disabled = !s.canSend;
      input.placeholder = s.canSend ? (opts.role === 'consultant' && s.status === 'pending' ? 'Reply to take this chat…' : 'Type a message…') : 'This chat is closed';
      form.hidden = !s.canSend && s.status !== 'pending';
      rate.hidden = !s.canRate;
      if (s.canRate && !rate.childNodes.length) {
        rate.append('How was this consultation? ');
        [1, 2, 3, 4, 5].forEach((n) => {
          const b = el('button', { type: 'button', textContent: '★', title: n + ' / 5' });
          b.onmouseenter = () => [...rate.querySelectorAll('button')].forEach((x, i) => x.classList.toggle('on', i < n));
          b.onclick = async () => { await post('/api/consult/rate', { sessionId: sid, rating: n }); rate.textContent = 'Thank you for your feedback!'; setTimeout(() => { rate.hidden = true; }, 2500); };
          rate.append(b);
        });
      }
      if (!s.canRate && !rate.hidden && rate.querySelector('button')) rate.hidden = true;
    }

    async function poll(force) {
      if (busy || sid === null) return;
      busy = true;
      const mySid = sid;
      const { status, data } = await api('/api/consult/session?id=' + mySid + '&after=' + lastId).catch(() => ({ status: 0, data: {} }));
      busy = false;
      if (mySid !== sid) return;
      if (!data.ok) {
        if (status === 404 || status === 403) { stop(); if (opts.onGone) opts.onGone(); }
        return;
      }
      renderMeta(data.session);
      const near = msgs.scrollHeight - msgs.scrollTop - msgs.clientHeight < 90;
      data.messages.forEach((m) => {
        msgs.append(el('div', { className: 'ch-msg ' + (m.mine ? 'mine' : 'theirs') }, m.content, el('small', { textContent: clock(m.at) })));
        lastId = Math.max(lastId, m.id);
      });
      if (data.messages.length && (near || force || lastId === data.messages[data.messages.length - 1].id && msgs.children.length === data.messages.length)) msgs.scrollTop = msgs.scrollHeight;
      if (opts.onUpdate) opts.onUpdate(data.session, data.messages);
    }

    async function send() {
      const content = input.value.trim();
      if (!content || sid === null) return;
      sendBtn.disabled = true; err.textContent = '';
      const { status, data } = await post('/api/consult/send', { sessionId: sid, content });
      sendBtn.disabled = false;
      if (!data.ok) {
        if (status === 409 && opts.onTaken) { opts.onTaken(); return; }
        err.textContent = data.error || 'Could not send your message.';
        return;
      }
      input.value = '';
      await poll(true);
    }
    sendBtn.onclick = send;
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });
    endBtn.onclick = async () => {
      if (!window.confirm('End this consultation?')) return;
      await post('/api/consult/end', { sessionId: sid });
      await poll(true);
    };

    function open(id) {
      stop();
      sid = id; lastId = 0; meta = null; msgs.textContent = ''; rate.textContent = ''; rate.hidden = true; err.textContent = '';
      empty.hidden = true; body.hidden = false;
      poll(true);
      timer = setInterval(poll, opts.interval);
    }
    function close() {
      stop(); sid = null; body.hidden = true; empty.hidden = false;
    }
    return { open, close, current: () => sid };
  }

  window.ScholarChatPane = { mount };
})();
