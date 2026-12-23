/* ScholarSeek side menu: adds a three-line button at the top-left of the navbar (students only). */
(function () {
  const CSS = `
.mn-left{display:flex;align-items:center;gap:12px}
.mn-burger{display:flex;align-items:center;justify-content:center;width:40px;height:40px;border:1.5px solid #E6EAF2;border-radius:12px;background:#fff;color:#0B1220;cursor:pointer;transition:all .15s}
.mn-burger:hover{border-color:#2563EB;color:#2563EB}
.mn-overlay{position:fixed;inset:0;z-index:300;background:rgba(11,18,32,.4);backdrop-filter:blur(4px);opacity:0;pointer-events:none;transition:opacity .2s}
.mn-overlay.on{opacity:1;pointer-events:auto}
.mn-drawer{position:fixed;top:0;left:0;bottom:0;z-index:301;width:310px;max-width:86vw;display:flex;flex-direction:column;background:#fff;box-shadow:0 0 60px rgba(11,18,32,.3);transform:translateX(-105%);transition:transform .25s;font-family:'Inter',sans-serif;color:#0B1220}
.mn-drawer.on{transform:none}
.mn-top{display:flex;align-items:center;gap:12px;padding:22px 20px;background:linear-gradient(120deg,#0B1220,#1e3a8a 60%,#2563EB);color:#fff}
.mn-av{flex:none;width:44px;height:44px;border-radius:50%;background:rgba(255,255,255,.18);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:1.15rem}
.mn-top b{display:block;font-size:.98rem}.mn-top small{opacity:.75;font-size:.76rem}
.mn-x{margin-left:auto;border:none;background:none;color:#fff;font-size:1.6rem;line-height:1;cursor:pointer}
.mn-list{flex:1;overflow-y:auto;padding:10px}
.mn-h{padding:14px 12px 6px;font-size:.66rem;font-weight:700;letter-spacing:.09em;text-transform:uppercase;color:#6B7280}
.mn-item{display:flex;align-items:center;gap:13px;width:100%;padding:11px 12px;border:none;border-radius:12px;background:none;font:inherit;font-size:.92rem;font-weight:600;color:#0B1220;text-decoration:none;text-align:left;cursor:pointer}
.mn-item:hover,.mn-item.on{background:#E8F0FE;color:#1d4ed8}
.mn-item svg{flex:none;width:19px;height:19px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.mn-badge{margin-left:auto;min-width:20px;padding:1px 8px;border-radius:50px;background:#DC2626;color:#fff;font-size:.7rem;font-weight:700;text-align:center}
.mn-burger{position:relative}
.mn-dot{position:absolute;top:-6px;right:-6px;min-width:18px;padding:0 5px;border-radius:50px;background:#DC2626;color:#fff;font-size:.66rem;font-weight:700;line-height:18px;text-align:center}
.mn-item.out{color:#DC2626}.mn-item.out:hover{background:#FEF2F2;color:#DC2626}`;

  const ICONS = {
    home: '<path d="M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
    compare: '<path d="M8 3 4 7l4 4"/><path d="M4 7h16"/><path d="m16 21 4-4-4-4"/><path d="M20 17H4"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    chat: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
    flag: '<path d="M4 22V4M4 4h13l-2 4 2 4H4"/>',
    out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5M21 12H9"/>',
    burger: '<path d="M3 6h18M3 12h18M3 18h18"/>',
    grid: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  };
  const icon = (name) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.innerHTML = ICONS[name]; return s; };  // static icons only
  function el(tag, props, ...kids) {
    const e = document.createElement(tag);
    Object.assign(e, props || {});
    kids.flat().forEach((k) => e.append(k));
    return e;
  }

  /* Top navigation links (Search, Compare, Consult, Applications) on every page, for every visitor. */
  const TOP_CSS = `
.tn-links{display:flex;align-items:center;gap:26px;list-style:none;margin:0;padding:0}
.tn-links a{display:flex;align-items:center;gap:5px;text-decoration:none;font-family:'Inter',sans-serif;font-size:.85rem;font-weight:500;color:#6B7280;transition:color .2s}
.tn-links a:hover,.tn-links a.on{color:#2563EB}
.tn-links a.on{font-weight:700}
.tn-links svg{flex:none;width:14px;height:14px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
@media (max-width:900px){.tn-links{gap:16px}.tn-links span{display:none}}`;
  function topLinks() {
    const nav = document.querySelector('nav');
    if (!nav) return;
    const here = location.pathname.split('/').pop() || 'index.html';
    let ul = nav.querySelector('.nav-links');
    if (!ul) {                                  // pages without their own links get the same four as the home page
      document.head.append(el('style', { textContent: TOP_CSS }));
      const item = (href, ic, label) => {
        const a = el('a', { href, title: label, className: here === href ? 'on' : '' }, icon(ic), el('span', { textContent: label }));
        return el('li', {}, a);
      };
      ul = el('ul', { className: 'tn-links' },
        item('universities.html', 'search', 'Search'), item('compare.html', 'compare', 'Compare'),
        item('chat.html', 'chat', 'Consult'), item('tracker.html', 'calendar', 'Applications'));
      const actions = nav.querySelector('.nav-actions');
      if (actions) nav.insertBefore(ul, actions); else nav.append(ul);
    }
  }

  /* Students get a "Dashboard" link as the first item of the top navigation (dashboard.html). */
  function dashboardLink() {
    const ul = document.querySelector('nav .nav-links, nav .tn-links');
    if (!ul || ul.querySelector('a[href="dashboard.html"]')) return;
    const here = location.pathname.split('/').pop() || 'index.html';
    const a = el('a', { href: 'dashboard.html', title: 'Dashboard', className: here === 'dashboard.html' ? 'on' : '' }, icon('grid'), el('span', { textContent: 'Dashboard' }));
    const svg = a.firstChild;                    // same size and stroke as the other nav icons
    svg.setAttribute('width', '14'); svg.setAttribute('height', '14'); svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor'); svg.setAttribute('stroke-width', '2'); svg.setAttribute('aria-hidden', 'true');
    if (here === 'dashboard.html') a.setAttribute('aria-current', 'page');
    ul.prepend(el('li', {}, a));
  }

  async function start() {
    topLinks();
    let me = {};
    try { me = await (await fetch('/api/me')).json(); } catch (e) { return; }
    const role = me.loggedIn ? me.user.role : '';
    if (role === 'student') dashboardLink();
    if (role !== 'student' && role !== 'admin' && role !== 'consultant') return;
    const nav = document.querySelector('nav');
    if (!nav || !nav.firstElementChild) return;

    document.head.append(el('style', { textContent: CSS }));
    const burger = el('button', { type: 'button', className: 'mn-burger', ariaLabel: 'Open menu', title: 'Menu' }, icon('burger'));
    burger.firstChild.setAttribute('width', '20'); burger.firstChild.setAttribute('height', '20');
    burger.firstChild.setAttribute('fill', 'none'); burger.firstChild.setAttribute('stroke', 'currentColor'); burger.firstChild.setAttribute('stroke-width', '2'); burger.firstChild.setAttribute('stroke-linecap', 'round');
    const first = nav.firstElementChild;
    const left = el('div', { className: 'mn-left' });
    nav.insertBefore(left, first);
    left.append(burger, first);

    const here = location.pathname.split('/').pop() || 'index.html';
    const link = (href, ic, label) => {
      const a = el('a', { href, className: 'mn-item' + (here === href.split('#')[0] && !href.includes('#') ? ' on' : '') }, icon(ic), label);
      return a;
    };
    const out = el('button', { type: 'button', className: 'mn-item out' }, icon('out'), 'Log out');
    const consultLink = link('consultant.html', 'chat', 'Consultant dashboard');
    const badge = el('span', { className: 'mn-badge', hidden: true });
    consultLink.append(badge);
    const close = el('button', { type: 'button', className: 'mn-x', textContent: '×', ariaLabel: 'Close menu' });
    const drawer = el('aside', { className: 'mn-drawer', role: 'dialog', ariaLabel: 'Menu' },
      el('div', { className: 'mn-top' }, el('div', { className: 'mn-av', textContent: me.user.name.charAt(0).toUpperCase() }),
        el('div', {}, el('b', { textContent: me.user.name }), el('small', { textContent: role === 'admin' ? 'Administrator' : role === 'consultant' ? 'Consultant' : 'Student account' })), close),
      el('div', { className: 'mn-list' },
        el('div', { className: 'mn-h', textContent: 'Explore' }),
        link('index.html', 'home', 'Home'), ...(role === 'student' ? [link('dashboard.html', 'grid', 'My dashboard')] : []),
        link('universities.html', 'search', 'Search universities'), link('compare.html', 'compare', 'Compare'),
        ...(role === 'consultant' ? [
          el('div', { className: 'mn-h', textContent: 'Consultant' }),
          consultLink, link('report.html', 'flag', 'Report a problem'), out,
        ] : role === 'admin' ? [
          el('div', { className: 'mn-h', textContent: 'Administration' }),
          link('admin.html', 'sliders', 'Admin dashboard'), link('admin_reports.html', 'flag', 'Manage reports'), out,
        ] : [
          link('tracker.html', 'calendar', 'My applications'), link('chat.html', 'chat', 'My consultations'),
          el('div', { className: 'mn-h', textContent: 'Your account' }),
          link('profile.html', 'user', 'Profile & preferences'), link('profile.html#account', 'sliders', 'Account settings'),
          link('report.html', 'flag', 'Report a problem'), out,
        ])));
    const overlay = el('div', { className: 'mn-overlay' });
    document.body.append(overlay, drawer);

    const open = () => { overlay.classList.add('on'); drawer.classList.add('on'); };
    const shut = () => { overlay.classList.remove('on'); drawer.classList.remove('on'); };
    burger.onclick = open; close.onclick = shut; overlay.onclick = shut;
    drawer.querySelectorAll('a.mn-item').forEach((a) => a.addEventListener('click', shut));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') shut(); });
    if (role === 'consultant') {         // keep the consultant "online" while they browse, and show how many chats wait
      const dot = el('span', { className: 'mn-dot', hidden: true });
      burger.append(dot);
      const ping = async () => {
        try {
          const r = await (await fetch('/api/consultant/ping')).json();
          if (!r.ok) return;
          dot.hidden = badge.hidden = !r.waiting;
          dot.textContent = r.waiting; badge.textContent = r.waiting + ' new';
        } catch (e) { /* server not reachable: try again later */ }
      };
      ping();
      setInterval(ping, 20000);
    }
    out.onclick = async () => { await fetch('/api/logout', { method: 'POST', body: new URLSearchParams({}) }); location.href = 'index.html'; };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
