/* ScholarSeek motion: smooth page transitions and UI animations shared by every page.
   Load it in <head> (before the page body) so the page-transition styles are ready before the first paint.
   Everything is skipped for visitors who ask their system for reduced motion. */
(function () {
  if (window.ssMotion) return;
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const crossDoc = 'CSSViewTransitionRule' in window;       // browser animates between pages by itself (Chrome, Edge, Safari 18.2+)
  const root = document.documentElement;
  const E = 'cubic-bezier(.2,.8,.2,1)';

  const CSS = reduce ? `
#ss-bar{display:none}` : `
@view-transition{navigation:auto}
::view-transition-old(root){animation:ss-page-out .16s cubic-bezier(.4,0,1,1) both}
::view-transition-new(root){animation:ss-page-in .36s ${E} .1s both}
nav:not([class]):not([aria-label]){view-transition-name:ss-nav}
::view-transition-group(ss-nav){animation:none}
::view-transition-old(ss-nav){display:none}
::view-transition-new(ss-nav){animation:none}
.mn-drawer:not(.on){visibility:hidden;transition:transform .25s,visibility 0s .25s}
.mn-drawer.on{visibility:visible;transition:transform .25s ${E}}
html{scroll-behavior:smooth}
html.ss-fb body{animation:ss-fade .34s ease-out backwards}
html.ss-leave body{opacity:0;transition:opacity .15s ease-in}
@keyframes ss-page-in{from{opacity:0;transform:translateY(10px)}}
@keyframes ss-page-out{to{opacity:0;transform:translateY(-6px)}}
@keyframes ss-fade{from{opacity:0}}
@keyframes ss-fade-out{to{opacity:0}}
@keyframes ss-rise{from{opacity:0;transform:translateY(8px)}}
@keyframes ss-pop{from{opacity:0;transform:translateY(14px) scale(.97)}}
@keyframes ss-pop-out{to{opacity:0;transform:translateY(8px) scale(.98)}}
@keyframes ss-pop-sm{from{opacity:0;transform:scale(.92)}}
@keyframes ss-pop-sm-out{to{opacity:0;transform:scale(.94)}}
.ss-open{animation:ss-fade .22s ease-out backwards}
.ss-open>:first-child{animation:ss-pop .34s ${E} backwards}
.ss-closing{animation:ss-fade-out .17s ease-in forwards;pointer-events:none}
.ss-closing>:first-child{animation:ss-pop-out .17s ease-in forwards}
.ss-open-sm{animation:ss-pop-sm .26s ${E} backwards}
.ss-closing-sm{animation:ss-pop-sm-out .15s ease-in forwards;pointer-events:none}
.sa-panel.ss-open-sm,.sa-panel.ss-closing-sm{transform-origin:100% 100%}
.ss-rise{animation:ss-rise .3s ${E} backwards}
.ss-item{animation:ss-rise .34s ${E} backwards}
.ss-rv{opacity:0;transform:translateY(18px)}
.ss-rv.ss-rv-in{opacity:1;transform:none;transition:opacity .6s ${E},transform .6s ${E}}
:where(button,.btn,a,input,select,textarea){transition:color .18s,background-color .18s,border-color .18s,box-shadow .18s,transform .18s}
:where(button,.btn):not(:disabled):active{transform:scale(.97)}
.tab{transition:background-color .2s,color .2s,box-shadow .2s}
#progress{transition:width .45s ${E}}
#ss-bar{position:fixed;top:0;left:0;right:0;height:3px;z-index:2147483000;pointer-events:none;transform-origin:0 50%;transform:scaleX(0);opacity:0;background:linear-gradient(90deg,#2563EB,#60A5FA);box-shadow:0 0 10px rgba(37,99,235,.5)}`;

  const style = document.createElement('style');
  style.id = 'ss-motion';
  style.textContent = CSS;
  (document.head || root).append(style);
  if (reduce) { window.ssMotion = { play() {} }; return; }
  if (!crossDoc) root.classList.add('ss-fb');

  /* Plays a one-off animation class and removes it afterwards, so it never stays on the element. */
  function play(el, cls, ms, delay) {
    if (!el || !el.classList) return;
    el.classList.remove(cls);
    void el.offsetWidth;                                     // restart the animation if it is already running
    if (delay) el.style.animationDelay = delay + 'ms';
    el.classList.add(cls);
    setTimeout(() => { el.classList.remove(cls); if (delay) el.style.animationDelay = ''; }, (ms || 400) + (delay || 0) + 50);
  }

  const SKIP = 'nav, header, footer, .mn-drawer, select, datalist, optgroup, svg, script, style, template, [data-ss-own]';   // [data-ss-own]: the page animates this part itself
  const skipped = (el) => !el.closest || !!el.closest(SKIP);
  function kind(el) {                                        // 'full' = full-screen dialog, 'small' = floating panel, '' = page content
    const cs = getComputedStyle(el);
    if (cs.position !== 'fixed') return '';
    const r = el.getBoundingClientRect();
    return r.width >= innerWidth * 0.9 && r.height >= innerHeight * 0.9 ? 'full' : 'small';
  }

  /* ---------- closing animation: hide dialogs and floating panels with a short fade instead of a jump ---------- */
  const hid = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'hidden');
  const closing = new WeakMap();
  if (hid && hid.set && hid.get) {
    Object.defineProperty(HTMLElement.prototype, 'hidden', {
      configurable: true,
      enumerable: hid.enumerable,
      get() { return hid.get.call(this); },
      set(v) {
        const c = closing.get(this);
        if (c) { clearTimeout(c.timer); this.classList.remove(c.cls); closing.delete(this); }
        if (v === true && !hid.get.call(this) && this.isConnected && this.getClientRects().length) {
          const k = kind(this);
          if (k) {
            const cls = k === 'full' ? 'ss-closing' : 'ss-closing-sm';
            this.classList.add(cls);
            closing.set(this, { cls, timer: setTimeout(() => { closing.delete(this); this.classList.remove(cls); hid.set.call(this, true); }, 170) });
            return;
          }
        }
        hid.set.call(this, v);
      },
    });
  }

  /* ---------- opening + list animations ---------- */
  function opened(el) {
    if (skipped(el) || !el.getClientRects().length) return;
    const k = kind(el);
    if (k === 'full') play(el, 'ss-open', 360);
    else if (k === 'small') play(el, 'ss-open-sm', 280);
    else play(el, 'ss-rise', 320);
  }
  function scrolls(el) {
    const o = getComputedStyle(el).overflowY;
    return o === 'auto' || o === 'scroll';
  }
  function added(parent, adds, removedText) {
    if (skipped(parent)) return;
    const items = adds.filter((n) => n.nodeType === 1 && !/^(SCRIPT|STYLE|LINK|OPTION|BR)$/.test(n.tagName));
    if (!items.length) return;
    // a refresh that puts back the same content (polling) is not animated
    if (removedText !== null && removedText === items.map((n) => n.textContent).join('')) return;
    if (items.length === 1 && parent.tagName !== 'TBODY' && !scrolls(parent)) return;   // single new element outside a list: leave it
    items.slice(0, 60).forEach((n, i) => play(n, 'ss-item', 340, Math.min(i, 12) * 28));
  }

  const mo = new MutationObserver((records) => {
    const groups = new Map();
    for (const r of records) {
      if (r.type === 'attributes') {
        if (r.oldValue !== null && !r.target.hasAttribute('hidden') && !closing.has(r.target)) opened(r.target);
        continue;
      }
      let g = groups.get(r.target);
      if (!g) groups.set(r.target, (g = { adds: [], removed: null }));
      r.addedNodes.forEach((n) => g.adds.push(n));
      if (r.removedNodes.length) g.removed = (g.removed || '') + Array.from(r.removedNodes).map((n) => n.textContent).join('');
    }
    groups.forEach((g, parent) => g.adds.length && parent.isConnected && added(parent, g.adds.filter((n) => n.isConnected), g.removed));
  });

  /* ---------- reveal page sections while scrolling ---------- */
  function reveal() {
    if (!('IntersectionObserver' in window) || document.body.hasAttribute('data-ss-noreveal')) return;   // pages can opt out of scroll reveals
    const els = Array.from(document.querySelectorAll('section, .card, .testimonial-card, .cta-card'))
      .filter((e) => !skipped(e) && !e.closest('[role="dialog"], #overlay, .pd-overlay, .sa-panel') && e.getBoundingClientRect().top > innerHeight)
      .slice(0, 40);
    const io = new IntersectionObserver((entries) => {
      entries.filter((en) => en.isIntersecting).forEach((en, i) => {
        const e = en.target;
        io.unobserve(e);
        e.style.transitionDelay = Math.min(i, 5) * 70 + 'ms';
        e.classList.add('ss-rv-in');
        setTimeout(() => { e.classList.remove('ss-rv', 'ss-rv-in'); e.style.transitionDelay = ''; }, 800 + Math.min(i, 5) * 70);
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    els.forEach((e) => { e.classList.add('ss-rv'); io.observe(e); });
  }

  /* ---------- onboarding: each new question slides in ---------- */
  function onboarding() {
    const title = document.getElementById('title'), prog = document.getElementById('progress');
    if (!title || !prog) return;
    new MutationObserver(() => {
      play(title, 'ss-rise', 320);
      const hint = document.getElementById('hint');
      if (hint && !hint.hidden) play(hint, 'ss-rise', 320, 40);
    }).observe(title, { childList: true, characterData: true, subtree: true });
  }

  /* ---------- thin loading bar for page changes and slow requests ---------- */
  let bar = null, busy = 0, showTimer = 0, shown = false;
  function barEl() {
    if (!bar) { bar = document.createElement('div'); bar.id = 'ss-bar'; document.body.append(bar); }
    return bar;
  }
  function barStart(wait) {
    if (!document.body) return;
    busy++;
    if (busy > 1 || shown) return;
    clearTimeout(showTimer);
    showTimer = setTimeout(() => {
      const b = barEl();
      shown = true;
      b.style.transition = 'none'; b.style.transform = 'scaleX(0)'; b.style.opacity = '1';
      void b.offsetWidth;
      b.style.transition = 'transform 8s cubic-bezier(.1,.7,.2,1)'; b.style.transform = 'scaleX(.85)';
    }, wait);
  }
  function barDone() {
    busy = Math.max(0, busy - 1);
    if (busy) return;
    clearTimeout(showTimer);
    if (!shown) return;
    shown = false;
    const b = barEl();
    b.style.transition = 'transform .25s ease-out, opacity .3s ease .2s'; b.style.transform = 'scaleX(1)'; b.style.opacity = '0';
  }
  const QUIET = /(chat|assistant|messages?|poll|inbox|unread|notif|heartbeat)/i;   // background refreshes do not show the bar
  if (window.fetch) {
    const nativeFetch = window.fetch;
    window.fetch = function (input, init) {
      const url = typeof input === 'string' ? input : (input && input.url) || '';
      const p = nativeFetch.apply(this, arguments);
      if (!QUIET.test(url)) { barStart(250); p.then(barDone, barDone); }
      return p;
    };
  }

  /* ---------- leaving the page ---------- */
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a || a.target && a.target !== '_self' || a.hasAttribute('download')) return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin || !/^https?:$/.test(url.protocol)) return;
    if (url.pathname === location.pathname && url.search === location.search) return;   // same page / #anchor
    barStart(120);
    if (crossDoc) return;                                    // the browser animates the change itself
    e.preventDefault();
    root.classList.add('ss-leave');
    setTimeout(() => { location.href = url.href; }, 150);
  });
  window.addEventListener('pageshow', (e) => {               // coming back with the Back button
    root.classList.remove('ss-leave');
    if (e.persisted) { busy = 1; barDone(); }
  });

  function init() {
    mo.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden'], attributeOldValue: true });
    reveal();
    onboarding();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.ssMotion = { play };
})();
