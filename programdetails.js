/* ScholarSeek program details popup (shared by the dashboard and the search page).
   Usage: window.openProgramDetails(program, triggerElement)
   program = { name, provider, type, destination, coverage, description, website, funded, levels[], eligible[], why[] }
   All text is set with textContent, never innerHTML. */
(function () {
  const CSS = `
.pd-overlay{position:fixed;inset:0;z-index:250;display:flex;align-items:center;justify-content:center;padding:24px;background:rgba(17,24,39,.45);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);font-family:'Inter',sans-serif}
.pd-overlay[hidden]{display:none}
.pd-card{position:relative;width:100%;max-width:560px;max-height:calc(100vh - 48px);overflow-y:auto;background:#fff;border-radius:18px;box-shadow:0 24px 60px rgba(0,0,0,.3);color:#111827}
.pd-close{position:absolute;top:12px;right:12px;width:34px;height:34px;border:none;border-radius:50%;background:rgba(255,255,255,.92);color:#111827;font-size:1.3rem;line-height:1;cursor:pointer}
.pd-head{padding:28px 28px 22px;border-radius:18px 18px 0 0;background:linear-gradient(120deg,#0B1220,#1e3a8a 60%,#2563EB);color:#fff}
.pd-badge{display:inline-block;font-size:.7rem;font-weight:700;padding:3px 11px;border-radius:50px;background:rgba(255,255,255,.16);margin-bottom:10px}
.pd-head h3{font-size:1.35rem;font-weight:800;letter-spacing:-.3px;line-height:1.25;padding-right:36px;margin:0}
.pd-head p{color:rgba(255,255,255,.78);font-size:.88rem;margin:5px 0 0}
.pd-body{padding:24px 28px 28px}
.pd-h{font-size:.7rem;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:#6B7280;margin:0 0 8px}
.pd-desc{font-size:.95rem;line-height:1.6;margin:0 0 14px}
.pd-facts{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:4px 0 18px}
.pd-facts div{background:#F6F8FC;border-radius:12px;padding:10px 12px}
.pd-facts div.wide{grid-column:1/-1}
.pd-facts small{display:block;color:#6B7280;font-size:.64rem;font-weight:700;text-transform:uppercase;letter-spacing:.05em;margin-bottom:3px}
.pd-facts span{font-size:.88rem;font-weight:600}
.pd-why{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:18px}
.pd-why span{font-size:.75rem;font-weight:600;color:#15803D;background:#E7F8EE;padding:4px 10px;border-radius:50px}
.pd-site{display:block;text-align:center;padding:13px 20px;border-radius:50px;background:#2563EB;color:#fff;font-weight:700;font-size:.92rem;text-decoration:none}
.pd-site:hover{background:#1d4ed8}
.pd-note{font-size:.78rem;color:#6B7280;margin:12px 0 0;text-align:center}
.pd-hide{display:none!important}
@media (max-width:520px){.pd-facts{grid-template-columns:1fr}}`;

  const TYPE = { degree: 'Scholarship', exchange: 'Student exchange', credit_transfer: 'Credit transfer', double_degree: 'Double degree' };
  const LEVEL = { Bachelor: "Bachelor's", Master: "Master's", Doctorate: 'Doctorate (PhD)' };

  function el(tag, props, ...kids) {
    const e = document.createElement(tag);
    Object.assign(e, props || {});
    kids.flat().forEach((k) => e.append(k));
    return e;
  }
  const fact = (label, value, wide) => el('div', { className: wide ? 'wide' : '' }, el('small', { textContent: label }), el('span', { textContent: value }));

  let ui = null, lastFocus = null;
  function build() {
    document.head.append(el('style', { textContent: CSS }));
    ui = {
      badge: el('span', { className: 'pd-badge' }), name: el('h3', { id: 'pd-name' }), provider: el('p'),
      desc: el('p', { className: 'pd-desc' }), facts: el('div', { className: 'pd-facts' }),
      why: el('div', { className: 'pd-why' }), whyWrap: null,
      site: el('a', { className: 'pd-site', target: '_blank', rel: 'noopener noreferrer', textContent: 'Visit official website ↗' }),
      note: el('p', { className: 'pd-note' }),
      close: el('button', { type: 'button', className: 'pd-close', textContent: '×', ariaLabel: 'Close' }),
    };
    ui.whyWrap = el('div', {}, el('p', { className: 'pd-h', textContent: 'Why it fits you' }), ui.why);
    const card = el('div', { className: 'pd-card', role: 'dialog' }, ui.close,
      el('div', { className: 'pd-head' }, ui.badge, ui.name, ui.provider),
      el('div', { className: 'pd-body' }, el('p', { className: 'pd-h', textContent: 'About this program' }), ui.desc, ui.facts, ui.whyWrap, ui.site, ui.note));
    card.setAttribute('aria-modal', 'true'); card.setAttribute('aria-labelledby', 'pd-name');
    ui.overlay = el('div', { className: 'pd-overlay', hidden: true }, card);
    document.body.append(ui.overlay);
    ui.close.onclick = close;
    ui.overlay.addEventListener('click', (e) => { if (e.target === ui.overlay) close(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !ui.overlay.hidden) close(); });
  }
  function close() {
    ui.overlay.hidden = true;
    document.body.style.overflow = '';
    if (lastFocus) lastFocus.focus();
  }

  window.openProgramDetails = function (o, trigger) {
    if (!ui) build();
    lastFocus = trigger || null;
    ui.badge.textContent = TYPE[o.type] || 'Program';
    ui.name.textContent = o.name;
    ui.provider.textContent = [o.provider, o.destination].filter(Boolean).join(' · ');
    ui.desc.textContent = o.description || o.coverage || 'No description available yet. Please check the official website.';
    ui.facts.textContent = '';
    ui.facts.append(
      fact('Program type', TYPE[o.type] || 'Program'),
      fact('Funding', o.funded === false ? 'Not funded (self-funded)' : 'Funded'),
      fact('Study levels', (o.levels || []).map((l) => LEVEL[l] || l).join(', ') || 'Not specified'),
      fact('Destination', o.destination || 'Not specified'));
    if (o.coverage) ui.facts.append(fact('What it covers', o.coverage, true));
    ui.facts.append(fact('Open to', o.eligible && o.eligible.length ? o.eligible.join(', ') + ' citizens' : 'All nationalities', true));
    ui.why.textContent = '';
    (o.why || []).forEach((w) => ui.why.append(el('span', { textContent: w })));
    ui.whyWrap.classList.toggle('pd-hide', !ui.why.childElementCount);
    const ok = /^https?:\/\//i.test(o.website || '');      // never render javascript: links from the database
    ui.site.classList.toggle('pd-hide', !ok);
    if (ok) ui.site.href = o.website; else ui.site.removeAttribute('href');
    ui.note.textContent = ok ? 'Always confirm eligibility and deadlines on the official website before applying.'
      : 'No official website is listed yet. Ask a consultant for help with this program.';
    ui.overlay.hidden = false;
    document.body.style.overflow = 'hidden';
    ui.close.focus();
  };
})();
