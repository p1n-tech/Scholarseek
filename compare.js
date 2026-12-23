/* ScholarSeek comparison component.
   Usage: const cmp = ScholarCompare.mount(hostElement, { updateUrl: true, stickyTop: 64 });
          await cmp.setSlots([{ uid: 1, pid: 5 }]);   // or { uid, major }
   It builds its own UI (and styles) inside hostElement. Each university is a column: its header card picks the
   university and program, and the comparison below is grouped (Cost, Requirements, Opportunities, About).
   The comparison updates by itself as soon as every column has a university and a program. */
(function () {
  const MAX = 4;
  const LABEL_W = 190;
  const CSS = `
.cmp{--blue:#2563EB;--blue-dark:#1d4ed8;--blue-light:#E8F0FE;--ink:#0B1220;--muted:#6B7280;--sub:#4B5563;--border:#E6EAF2;--green:#166534;--green-bg:#DCFCE7;--amber:#92400E;--amber-bg:#FEF3C7;font-family:'Inter',sans-serif;color:var(--ink);-webkit-font-smoothing:antialiased}
.cmp [hidden]{display:none!important}
.cmp-bar{display:flex;flex-wrap:wrap;align-items:center;gap:10px 16px;margin-bottom:14px}
.cmp-count{font-size:.9rem;color:var(--sub);margin-right:auto}
.cmp-count b{color:var(--ink)}
.cmp-switch{display:inline-flex;align-items:center;gap:10px;min-height:40px;font-size:.88rem;font-weight:500;color:#1F2937;cursor:pointer}
.cmp-switch input{appearance:none;-webkit-appearance:none;position:relative;width:40px;height:22px;margin:0;border-radius:50px;background:#CBD5E1;cursor:pointer;transition:background .2s}
.cmp-switch input::after{content:'';position:absolute;top:3px;left:3px;width:16px;height:16px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.25);transition:transform .2s}
.cmp-switch input:checked{background:var(--blue)}
.cmp-switch input:checked::after{transform:translateX(18px)}
.cmp-switch input:focus-visible{outline:3px solid rgba(37,99,235,.35);outline-offset:2px}
.cmp-btn{min-height:40px;padding:0 16px;border:1px solid #D7DDE8;border-radius:12px;background:#fff;font:inherit;font-size:.86rem;font-weight:600;color:var(--ink);cursor:pointer}
.cmp-btn:hover{border-color:var(--blue);color:var(--blue-dark)}
.cmp-head{position:sticky;top:var(--cmp-top,64px);z-index:20;display:grid;gap:0;padding:14px 0 12px;background:var(--cmp-bg,#F6F8FC)}
.cmp-me{padding-right:14px;display:flex;flex-direction:column;justify-content:flex-end;gap:3px}
.cmp-me .k{font-size:.66rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--sub)}
.cmp-me b{font-size:.88rem}
.cmp-me a{font-size:.8rem}
.cmp-slot{position:relative;margin:0 6px;padding:14px;display:flex;flex-direction:column;gap:10px;background:#fff;border:1px solid var(--border);border-radius:16px;min-width:0}
.cmp-slot.empty{border:1.5px dashed #C9D3E6;background:#FAFBFE}
.cmp-uni{display:flex;align-items:center;gap:10px;padding-right:26px;min-width:0}
.cmp-av{flex:none;width:38px;height:38px;border-radius:11px;color:#fff;font-weight:800;display:flex;align-items:center;justify-content:center}
.cmp-uname{font-weight:700;font-size:.92rem;line-height:1.25}
.cmp-uloc{font-size:.76rem;color:var(--sub)}
.cmp-x{position:absolute;top:6px;right:6px;width:32px;height:32px;border:none;border-radius:8px;background:none;font-size:1.15rem;line-height:1;color:var(--muted);cursor:pointer}
.cmp-x:hover{background:#FEE2E2;color:#B91C1C}
.cmp-combo{position:relative}
.cmp input[type=text],.cmp select{width:100%;padding:10px 12px;border:1px solid #D7DDE8;border-radius:10px;background:#fff;font:inherit;font-size:.85rem;color:var(--ink);outline:none;transition:border-color .15s,box-shadow .15s}
.cmp input[type=text]:focus,.cmp select:focus{border-color:var(--blue);box-shadow:0 0 0 4px rgba(37,99,235,.12)}
.cmp select:disabled{opacity:.55}
.cmp-plabel{font-size:.64rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--sub);margin-bottom:4px;display:block}
.cmp-list{position:absolute;top:100%;left:0;right:0;z-index:30;margin-top:6px;padding:6px;list-style:none;background:#fff;border:1px solid var(--border);border-radius:14px;box-shadow:0 16px 40px rgba(15,23,42,.14);max-height:240px;overflow-y:auto}
.cmp-list li{padding:9px 11px;border-radius:8px;font-size:.86rem;cursor:pointer}
.cmp-list li small{display:block;color:var(--muted);font-size:.74rem}
.cmp-list li:hover{background:var(--blue-light)}
.cmp-list li.empty{color:var(--muted);cursor:default}
.cmp-msg{margin:6px 0 0;padding:14px 16px;border-radius:12px;background:#fff;border:1px dashed #C9D3E6;color:var(--sub);font-size:.88rem}
.cmp-msg.err{border-style:solid;border-color:#FECACA;background:#FEF2F2;color:#B91C1C;font-weight:600}
.cmp-sec{margin-top:26px}
.cmp-sec h3{display:flex;align-items:baseline;gap:12px;margin:0 0 10px;font-size:1.02rem;font-weight:700}
.cmp-sec h3 span{font-size:.8rem;font-weight:500;color:var(--sub)}
.cmp-wrap{overflow-x:auto}
.cmp-t{width:100%;min-width:560px;table-layout:fixed;border-collapse:separate;border-spacing:0;overflow:clip;background:#fff;border:1px solid var(--border);border-radius:16px;font-size:.88rem}
.cmp-t th,.cmp-t td{padding:14px 18px;border-bottom:1px solid #EEF1F6;vertical-align:top;text-align:left;overflow-wrap:anywhere}
.cmp-t th{font-size:.8rem;font-weight:600;color:#374151;background:#FAFBFD}
.cmp-t tr:last-child th,.cmp-t tr:last-child td{border-bottom:none}
.cmp-t tr.same td{color:#374151}
.cmp-row{display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px}
.cmp-col{display:flex;flex-direction:column;align-items:flex-start;gap:6px}
.cmp-big{font-weight:800;font-size:1.15rem}
.cmp-bar-track{width:100%;height:6px;border-radius:50px;background:#EEF1F6}
.cmp-bar-fill{height:6px;border-radius:50px;background:var(--blue)}
.cmp-diff{font-size:.78rem;color:var(--sub)}
.cmp-tag{display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:50px;font-size:.72rem;font-weight:700;white-space:nowrap}
.cmp-tag svg{width:12px;height:12px;fill:none;stroke:currentColor;stroke-width:3;stroke-linecap:round;stroke-linejoin:round}
.cmp-tag.good{background:var(--green-bg);color:var(--green)}
.cmp-tag.warn{background:var(--amber-bg);color:var(--amber)}
.cmp-tag.part{background:var(--blue-light);color:var(--blue-dark)}
.cmp-muted{color:var(--muted)}
.cmp-plain{margin:0;padding-left:18px;line-height:1.55}
.cmp-text{line-height:1.55;display:-webkit-box;-webkit-line-clamp:5;-webkit-box-orient:vertical;overflow:hidden}
.cmp a{color:var(--blue-dark)}
@media (max-width:760px){.cmp-head{position:static}.cmp-me{display:none}}`;

  const CHECK = '<path d="M5 12l5 5 9-10"/>';
  const ALERT = '<path d="M12 8v5M12 17h.01"/><circle cx="12" cy="12" r="9"/>';
  const SHADES = ['#2563EB', '#0EA5E9', '#7C3AED', '#DB2777', '#EA580C', '#16A34A', '#0D9488', '#9333EA', '#DC2626', '#CA8A04'];

  function el(tag, props, ...kids) {
    const e = document.createElement(tag);
    Object.assign(e, props || {});
    kids.flat().forEach((k) => e.append(k));
    return e;
  }
  function icon(paths) {                                  // static icons only
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = paths;
    return s;
  }
  async function api(path) {
    const res = await fetch(path);
    let data = {};
    try { data = await res.json(); } catch (e) { /* non-JSON */ }
    return data;
  }
  const money = (n) => (n == null || Number.isNaN(n) ? 'Not listed' : '$' + Math.round(n).toLocaleString('en-US'));   // null = fee not listed
  const muted = (t) => el('span', { className: 'cmp-muted', textContent: t });
  const tag = (kind, text, ic) => el('span', { className: 'cmp-tag ' + kind }, ic ? icon(ic) : '', text);
  const LEVEL_SHORT = { Bachelor: "Bachelor's", Master: "Master's", Doctorate: 'PhD' };
  const initialOf = (name) => {
    const skip = ['the', 'university', 'universiti', 'universitas', 'universite', 'université', 'of', 'college', 'institute', 'de', 'la'];
    const w = name.split(/\s+/).find((x) => !skip.includes(x.toLowerCase())) || name;
    return w.charAt(0).toUpperCase();
  };
  const shade = (name) => { let h = 0; for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return SHADES[h % SHADES.length]; };

  function mount(host, opts) {
    opts = opts || {};
    if (!document.getElementById('cmp-style')) document.head.append(el('style', { id: 'cmp-style', textContent: CSS }));
    host.classList.add('cmp');
    host.style.setProperty('--cmp-top', (opts.stickyTop == null ? 64 : opts.stickyTop) + 'px');
    if (opts.background) host.style.setProperty('--cmp-bg', opts.background);
    host.textContent = '';

    const count = el('span', { className: 'cmp-count' });
    const diffOnly = el('input', { type: 'checkbox', role: 'switch' });
    const addBtn = el('button', { type: 'button', className: 'cmp-btn', textContent: '+ Add university' });
    const fromSearchBtn = el('button', { type: 'button', className: 'cmp-btn', textContent: 'Add from search page', hidden: opts.fromSearch === false });
    const head = el('div', { className: 'cmp-head' });
    const msg = el('p', { className: 'cmp-msg', hidden: true });
    const result = el('div', { className: 'cmp-result', hidden: true });
    host.append(el('div', { className: 'cmp-bar' }, count, el('label', { className: 'cmp-switch' }, diffOnly, 'Show differences only'), addBtn, fromSearchBtn),
      head, msg, result);

    // Save the programs chosen so far, then jump to the search page to pick more there.
    fromSearchBtn.onclick = () => {
      const chosen = [];
      slots.forEach((s) => {
        const p = s.uni && s.programs.find((x) => String(x.id) === String(s.programId));
        if (p) chosen.push({ id: s.uni.id, pid: p.id, major: p.major, level: p.level, tuition: p.tuition, name: s.uni.name, country: s.uni.country || '' });
      });
      try { sessionStorage.setItem('ss_cmp_pick', JSON.stringify(chosen.slice(0, 4))); } catch (e) { /* storage blocked */ }
      location.href = 'universities.html?pick=1';
    };

    // The student's own scores, to check each program's minimums against them.
    const me = { gpa: null, ielts: null, known: false };
    const meBox = el('div', { className: 'cmp-me' });
    function drawMe() {
      meBox.textContent = '';
      meBox.append(el('span', { className: 'k', textContent: 'Your profile' }));
      const parts = [];
      if (me.gpa != null) parts.push('GPA ' + me.gpa.toFixed(2));
      if (me.ielts != null) parts.push('IELTS ' + me.ielts.toFixed(1));
      meBox.append(el('b', { textContent: parts.length ? parts.join(' · ') : 'No scores yet' }),
        el('a', { href: 'profile.html', textContent: parts.length ? 'Edit profile' : 'Add your scores' }));
    }
    api('/api/profile').then((d) => {
      if (!d.ok) return;
      me.known = true;
      me.gpa = d.gpa != null ? Number(d.gpa) : null;
      const p = d.profile;
      me.ielts = p && p.has_ielts && p.ielts_score != null ? Number(p.ielts_score) : null;
      drawMe();
      if (lastItems) renderResult(lastItems);
    }).catch(() => {});
    drawMe();

    let slots = [];                                   // { uni, programs, programId }
    let lastItems = null;
    const blank = () => ({ uni: null, programs: [], programId: '' });
    const columns = (n) => LABEL_W + 'px repeat(' + n + ', minmax(0, 1fr))';

    function renderSlots() {
      head.textContent = '';
      head.style.gridTemplateColumns = columns(slots.length);
      head.append(meBox);
      slots.forEach((s, i) => {
        const sel = el('select', { ariaLabel: 'Program at university ' + (i + 1) });
        const fillSelect = () => {
          sel.textContent = '';
          sel.append(el('option', { value: '', textContent: s.programs.length ? 'Choose a program' : 'Choose a university first' }));
          s.programs.forEach((p) => sel.append(el('option', { value: p.id, textContent: p.major + ' · ' + (LEVEL_SHORT[p.level] || p.level) + ' · ' + (p.tuition == null ? 'fee not listed' : money(p.tuition) + '/yr') })));
          sel.value = s.programId;
          sel.disabled = !s.programs.length;
        };
        fillSelect();
        sel.onchange = () => { s.programId = sel.value; autoCompare(); };

        const card = el('div', { className: 'cmp-slot' + (s.uni ? '' : ' empty') });
        if (s.uni) {
          const av = el('span', { className: 'cmp-av', textContent: initialOf(s.uni.name) });
          av.style.background = shade(s.uni.name);
          card.append(el('div', { className: 'cmp-uni' }, av,
            el('div', { style: 'min-width:0' }, el('div', { className: 'cmp-uname', textContent: s.uni.name }),
              el('div', { className: 'cmp-uloc', textContent: [s.uni.city, s.uni.country].filter(Boolean).join(', ') }))));
        } else {
          const input = el('input', { type: 'text', placeholder: 'Search a university…', autocomplete: 'off', maxLength: 100, ariaLabel: 'University ' + (i + 1) });
          const list = el('ul', { className: 'cmp-list', hidden: true });
          let timer, seq = 0;
          const close = () => { list.hidden = true; };
          async function load() {
            const my = ++seq;
            const data = await api('/api/compare/universities?q=' + encodeURIComponent(input.value.trim())).catch(() => ({}));
            if (my !== seq) return;
            list.textContent = '';
            const found = data.ok ? data.universities : [];
            found.forEach((u) => {
              const li = el('li', {}, u.name, el('small', { textContent: [u.city, u.country].filter(Boolean).join(', ') }));
              li.onmousedown = async (e) => {
                e.preventDefault();
                close();
                const r = await api('/api/compare/programs?university_id=' + u.id).catch(() => ({}));
                if (!r.ok) return;
                s.uni = r.university; s.programs = r.programs;
                s.programId = r.programs.length === 1 ? String(r.programs[0].id) : '';   // only one program: pick it
                renderSlots();
                autoCompare();
              };
              list.append(li);
            });
            if (!found.length) list.append(el('li', { className: 'empty', textContent: 'No matching universities' }));
            list.hidden = false;
          }
          input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(load, 150); });
          input.addEventListener('focus', load);
          input.addEventListener('blur', close);
          input.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
          card.append(el('span', { className: 'cmp-plabel', textContent: 'University ' + (i + 1) }), el('div', { className: 'cmp-combo' }, input, list));
        }
        card.append(el('label', {}, el('span', { className: 'cmp-plabel', textContent: 'Program' }), sel));
        if (s.uni || slots.length > 2) {
          const x = el('button', { type: 'button', className: 'cmp-x', textContent: '×', ariaLabel: s.uni ? 'Remove ' + s.uni.name : 'Remove this column' });
          x.onclick = () => {
            if (slots.length > 2) slots.splice(i, 1); else slots[i] = blank();
            renderSlots();
            autoCompare();
          };
          card.append(x);
        }
        head.append(card);
      });
      const used = slots.filter((s) => s.uni).length;
      count.textContent = '';
      count.append(el('b', { textContent: used + ' of ' + MAX }), ' universities · amounts in USD per year');
      addBtn.hidden = slots.length >= MAX;
    }
    addBtn.onclick = () => { if (slots.length < MAX) { slots.push(blank()); renderSlots(); autoCompare(); } };

    // specs: [{ uid, pid } | { uid, major }]; replaces the current selection
    async function setSlots(specs) {
      specs = (specs || []).filter((s) => s.uid).slice(0, MAX);
      const loaded = await Promise.all(specs.map((s) => api('/api/compare/programs?university_id=' + s.uid).catch(() => ({}))));
      slots = [];
      loaded.forEach((d, i) => {
        if (!d.ok) return;
        const s = specs[i];
        const prog = d.programs.find((p) => p.id === s.pid) || d.programs.find((p) => s.major && p.major.toLowerCase() === s.major.toLowerCase());
        slots.push({ uni: d.university, programs: d.programs, programId: prog ? String(prog.id) : '' });
      });
      while (slots.length < 2) slots.push(blank());
      renderSlots();
      autoCompare();
    }

    let cmpSeq = 0;
    async function autoCompare() {
      const ready = slots.filter((s) => s.uni && s.programId);
      const my = ++cmpSeq;
      if (ready.length !== slots.length || ready.length < 2) {
        result.hidden = true; lastItems = null;
        msg.className = 'cmp-msg';
        msg.textContent = 'Choose a university and a program in every column. The comparison appears here by itself.';
        msg.hidden = false;
        return;
      }
      const params = new URLSearchParams();
      slots.forEach((s) => params.append('item', s.uni.id + ':' + s.programId));
      const data = await api('/api/compare?' + params).catch(() => ({}));
      if (my !== cmpSeq) return;                         // a newer choice already replaced this one
      if (!data.ok) { msg.className = 'cmp-msg err'; msg.textContent = data.error || 'Could not compare. Is the server running?'; msg.hidden = false; result.hidden = true; return; }
      msg.hidden = true;
      if (opts.updateUrl) history.replaceState(null, '', 'compare.html?' + params);
      renderResult(data.items);
    }

    // Marks the best value of a row: rule.best 'min' or 'max'; no mark when values are all equal or missing.
    function winners(items, rule) {
      const vals = items.map(rule.key).map((v) => (v == null ? NaN : v));
      const valid = vals.filter((v) => !Number.isNaN(v));
      const target = rule.best === 'min' ? Math.min(...valid) : Math.max(...valid);
      const out = new Set();
      if (valid.length > 1 && new Set(valid).size > 1 && !(rule.best === 'max' && target === 0)) vals.forEach((v, k) => { if (v === target) out.add(k); });
      return out;
    }

    function fit(min, mine, digits) {
      if (min == null) return muted('Not specified');
      const box = el('div', { className: 'cmp-col' }, el('b', { textContent: min.toFixed(digits) }));
      if (mine != null) {
        if (mine >= min) box.append(tag('good', 'You meet it (' + mine.toFixed(digits) + ')', CHECK));
        else box.append(tag('warn', 'You are ' + (min - mine).toFixed(digits) + ' short (' + mine.toFixed(digits) + ')', ALERT));
      }
      return box;
    }

    function renderResult(items) {
      lastItems = items;
      const list = (arr, empty) => (arr.length ? el('ul', { className: 'cmp-plain' }, arr.map((t) => el('li', { textContent: t }))) : muted(empty));
      const note = (t, empty) => (t ? el('span', { className: 'cmp-text', textContent: t, title: t }) : muted(empty));
      const totals = items.map((i) => i.total).filter((t) => t != null);
      const cheapest = Math.min(...totals), dearest = Math.max(...totals);
      const total = (i) => {
        const box = el('div', { className: 'cmp-col', style: 'width:100%' });
        if (i.total == null) { box.append(el('b', { textContent: 'Fee not listed' })); return box; }
        box.append(el('div', { className: 'cmp-row' }, el('span', { className: 'cmp-big', textContent: money(i.total) }),
          i.total > cheapest ? el('span', { className: 'cmp-diff', textContent: '+' + money(i.total - cheapest) + ' vs cheapest' }) : ''));
        const fill = el('div', { className: 'cmp-bar-fill' });
        fill.style.width = Math.max(4, Math.round(i.total / dearest * 100)) + '%';
        box.append(el('div', { className: 'cmp-bar-track', ariaHidden: 'true' }, fill));
        return box;
      };
      const reviews = (i) => (i.university.reviewCount
        ? '★ ' + i.university.rating.toFixed(1) + ' (' + i.university.reviewCount + ' review' + (i.university.reviewCount === 1 ? '' : 's') + ')'
        : muted('No reviews yet'));
      const sections = [
        ['Cost', 'The lowest values are marked', [
          ['Total per year', total, { key: (i) => i.total, best: 'min', label: 'Lowest' }],
          ['Tuition', (i) => el('b', { textContent: money(i.tuition) }), { key: (i) => i.tuition, best: 'min', label: 'Lowest' }],
          ['Living cost', (i) => el('span', {}, el('b', { textContent: money(i.living / 12) }), ' / month'), { key: (i) => i.living, best: 'min', label: 'Lowest' }],
        ]],
        ['Requirements', me.known ? 'Checked against your profile' : '', [
          ['Minimum GPA', (i) => fit(i.program.minGpa, me.gpa, 2)],
          ['Minimum IELTS', (i) => fit(i.program.minIelts, me.ielts, 1)],
          ['Degree level', (i) => LEVEL_SHORT[i.program.level] || i.program.level],
        ]],
        ['Opportunities', '', [
          ['Scholarships', (i) => list(i.scholarships, 'None listed'), { key: (i) => i.scholarships.length, best: 'max', label: 'Most' }],
          ['Partner university', (i) => (i.university.partner ? el('div', { className: 'cmp-col' }, tag('part', 'Partner'), el('span', { className: 'cmp-diff', textContent: 'Our consultants help with the application' })) : muted('No'))],
          ['Student reviews', reviews, { key: (i) => (i.university.reviewCount ? i.university.rating : null), best: 'max', label: 'Highest' }],
        ]],
        ['About', '', [
          ['Location', (i) => [i.university.city, i.university.country].filter(Boolean).join(', ')],
          ['Admission notes', (i) => note(i.university.admissionNotes, 'None listed')],
          ['About', (i) => note(i.university.description, 'No description yet')],
          ['Links', (i) => el('div', { className: 'cmp-col' },
            /^https?:\/\//i.test(i.university.website) ? el('a', { href: i.university.website, target: '_blank', rel: 'noopener noreferrer', textContent: 'Official website ↗' }) : muted('No website listed'),
            el('a', { href: 'universities.html?university=' + i.university.id + '&name=' + encodeURIComponent(i.university.name), textContent: 'All programs at this university' }))],
        ]],
      ];
      result.textContent = '';
      sections.forEach(([title, sub, rows]) => {
        const body = el('tbody', {});
        rows.forEach(([label, fn, rule], r) => {
          const best = rule ? winners(items, rule) : new Set();
          const cells = items.map((i, k) => {
            const td = el('td', {}, fn(i));
            if (best.has(k)) {
              const first = td.firstChild;
              if (first && first.classList && (first.classList.contains('cmp-col') || first.classList.contains('cmp-row'))) (first.querySelector('.cmp-row') || first).append(tag('good', rule.label, CHECK));
              else td.append(' ', tag('good', rule.label, CHECK));
            }
            return td;
          });
          const same = new Set(cells.map((c) => c.textContent.trim())).size === 1;
          const th = el('th', { scope: 'row', textContent: label });
          if (r === 0) { th.style.width = LABEL_W + 'px'; }
          body.append(el('tr', { className: same ? 'same' : '' }, th, cells));
        });
        const table = el('table', { className: 'cmp-t' }, body);
        result.append(el('section', { className: 'cmp-sec' }, el('h3', {}, title, sub ? el('span', { textContent: sub }) : ''), el('div', { className: 'cmp-wrap' }, table)));
      });
      applyDiff();
      result.hidden = false;
    }
    function applyDiff() {
      result.querySelectorAll('tr.same').forEach((tr) => { tr.hidden = diffOnly.checked; });
      result.querySelectorAll('.cmp-sec').forEach((sec) => { sec.hidden = diffOnly.checked && !sec.querySelector('tr:not([hidden])'); });
    }
    diffOnly.addEventListener('change', applyDiff);

    slots = [blank(), blank()];
    renderSlots();
    autoCompare();
    return { setSlots, compare: autoCompare };
  }

  window.ScholarCompare = { mount };
})();
