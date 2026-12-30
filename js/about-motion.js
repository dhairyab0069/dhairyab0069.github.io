// Foreground life for the About panel:
//  - sections and cards ease in on scroll (reveal)
//  - small cards lean toward the pointer in 3D
//  - each window has three traffic lights, one size each: red minimizes it to its title bar
//    (with a one-line summary), yellow is the normal size, green maximizes it over the page
//    (as tall as its content, with extra detail from the Journey data; Esc also restores)
//  - the "Mode" in the status strip cycles through what I do
//  - a live session uptime counter in the telemetry panel
//
// Design choices:
// - Tilt is driven from a rAF loop with exponential smoothing (no overshoot) and sets
//   CSS variables only; the loop sleeps when every card has settled.
// - Minimize animates height with the Web Animations API starting from the panel's
//   current on-screen height, so toggling mid-animation reverses smoothly.
// - Reduced motion: no tilt, no cycling, no height animation (panels just switch).

import { reveal, prefersReducedMotion } from './motion.js';

const TILT_SELECTOR = '.philo-card, .module, .pub-card';
const EASE = 'cubic-bezier(.22,1,.36,1)';
const ROLES = ['ml-researcher', 'benchmark-builder', 'rust-tinkerer', 'teaching-assistant'];

/** Cards inside `panel` that match `selector` lean toward the pointer. Other panels (Projects) reuse it. */
export function initTilt(panel, selector = TILT_SELECTOR) {
  const state = new Map(); // el -> { x, y, tx, ty }
  let raf = 0, last = 0;
  const tick = (now) => {
    raf = 0;
    const k = 1 - Math.exp(-Math.min(64, now - (last || now)) / 110);
    last = now;
    let moving = false;
    for (const [el, s] of state) {
      s.x += (s.tx - s.x) * k; s.y += (s.ty - s.y) * k;
      if (Math.abs(s.tx - s.x) < 0.001 && Math.abs(s.ty - s.y) < 0.001 && s.tx === 0 && s.ty === 0) {
        el.style.removeProperty('--tx'); el.style.removeProperty('--ty'); el.classList.remove('tilting'); state.delete(el);
        continue;
      }
      el.style.setProperty('--tx', s.x.toFixed(4)); el.style.setProperty('--ty', s.y.toFixed(4));
      moving = true;
    }
    if (moving) raf = requestAnimationFrame(tick); else last = 0;
  };
  const wake = () => { if (!raf) raf = requestAnimationFrame(tick); };
  const get = (el) => state.get(el) || (state.set(el, { x: 0, y: 0, tx: 0, ty: 0 }), el.classList.add('tilting'), state.get(el));

  panel.addEventListener('pointermove', (e) => {
    const el = e.target.closest(selector);
    if (!el || e.pointerType === 'touch' || prefersReducedMotion()) return;
    const r = el.getBoundingClientRect();
    const s = get(el);
    s.tx = ((e.clientX - r.left) / r.width) * 2 - 1;
    s.ty = ((e.clientY - r.top) / r.height) * 2 - 1;
    wake();
  });
  panel.addEventListener('pointerout', (e) => {
    const el = e.target.closest(selector);
    if (!el || el.contains(e.relatedTarget)) return;
    const s = state.get(el);
    if (s) { s.tx = 0; s.ty = 0; wake(); }
  });
}

// Three lights, one size each (none of them toggles): red minimizes, yellow is the normal
// size, green maximizes. The current size's light is pressed.
export const LIGHTS = `<button type="button" class="light light-min" data-size="min" aria-pressed="false" aria-label="Minimize" title="Minimize"><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 6h6"/></svg></button>
  <button type="button" class="light light-mid" data-size="normal" aria-pressed="true" aria-label="Normal size" title="Normal size"><svg viewBox="0 0 12 12" aria-hidden="true"><rect x="3.2" y="3.2" width="5.6" height="5.6" rx="1"/></svg></button>
  <button type="button" class="light light-max" data-size="max" aria-pressed="false" aria-label="Maximize" title="Maximize"><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 7V3h4M9 5v4H5"/></svg></button>`;

const escHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// A maximized window shows more: the longer write-up of the same role or project from the
// Journey data (data/journey.json), matched by the entry's heading. Loaded once, when idle.
const MORE = [[/ACLab/, 'aclab'], [/CACTILab/, 'cactilab'], [/CS 3100/, 'pdp'], [/Escalion/, 'escalion'],
  [/ECG|Taxi/, 'ml-projects'], [/Senator|Student Government/, 'senate']];
let journey = null;
const journeyItems = () => journey ??= fetch('./data/journey.json').then((r) => r.json()).then((j) => {
  const m = new Map();
  j.chapters.forEach((c) => c.nodes?.forEach((n) => n.items?.forEach((it) => m.set(it.id, it))));
  return m;
}).catch(() => new Map());

function addMore(win, items) {
  if (win.dataset.more) return;
  win.dataset.more = '1';
  const used = new Set();
  win.querySelectorAll('.career-item').forEach((el) => {
    const head = el.querySelector('h3')?.textContent || '';
    const hit = MORE.find(([re, id]) => re.test(head) && !used.has(id));
    const it = hit && items.get(hit[1]);
    if (!it?.detail) return;
    used.add(hit[1]);
    const links = Object.entries(it.links || {}).map(([label, href]) => `<a class="run-btn" href="${escHtml(href)}" target="_blank" rel="noopener">${escHtml(label)} ↗</a>`).join(' ');
    el.insertAdjacentHTML('beforeend', `<div class="win-more"><p>${escHtml(it.detail)}</p>${it.tags?.length ? `<div class="chips">${it.tags.map((x) => `<span class="chip">${escHtml(x)}</span>`).join('')}</div>` : ''}${links ? `<div class="win-more-links">${links}</div>` : ''}</div>`);
  });
}

// A minimized window keeps a one-line summary in its title bar: how many entries and their names.
function summaryOf(win) {
  const body = [...win.children].filter((el) => !el.classList.contains('chrome'));
  let heads = body.flatMap((el) => [...el.querySelectorAll('h3')]);
  if (!heads.length) heads = body.flatMap((el) => [...el.querySelectorAll('h2:not(.win-h), h4')]);
  const names = heads.map((h) => h.textContent.trim().replace(/\s+/g, ' ')).filter(Boolean);
  if (names.length) return `${names.length} ${names.length === 1 ? 'entry' : 'entries'} · ${names.join(' · ')}`;
  return body.map((el) => el.textContent).join(' ').replace(/\s+/g, ' ').trim().slice(0, 140);
}

// At normal size a window lists at most CAP items in each list (entries, boxes, bullets,
// publications); the rest stay in the page but hidden until the window is maximized, and a
// small "+N more" button maximizes it. Lists can render late (publications come from JSON),
// so the cap is re-applied when the window's content changes.
const CAP = 5;
const CAP_SETS = ['.pub-list > .pub-card', '.career-sec > .career-item', '.ci-grid > .ci-chip', '.career-item > ul > li'];

function capLists(win, toMax) {
  CAP_SETS.forEach((sel) => {
    const byParent = new Map();
    win.querySelectorAll(sel).forEach((el) => {
      if (!byParent.has(el.parentElement)) byParent.set(el.parentElement, []);
      byParent.get(el.parentElement).push(el);
    });
    byParent.forEach((items, parent) => {
      items.forEach((el, i) => el.classList.toggle('cap-hidden', i >= CAP));
      const extra = items.length - CAP;
      let more = parent.nextElementSibling?.classList.contains('cap-more') ? parent.nextElementSibling : null;
      if (extra <= 0) { more?.remove(); return; }
      if (!more) {
        more = document.createElement('button');
        more.type = 'button';
        more.className = 'run-btn cap-more';
        more.addEventListener('click', toMax);
        parent.after(more);
      }
      const label = `+${extra} more · maximize to see all`;
      if (more.textContent !== label) more.textContent = label;
    });
  });
}

function initWindows(panel) {
  let maxed = null; // the window that fills the screen, if any

  panel.querySelectorAll('.deck, .info-tower, .about-extra, .win').forEach((win) => {
    const chrome = win.querySelector(':scope > .chrome');
    const dots = chrome?.querySelector('.dots');
    if (!dots) return;
    const lights = document.createElement('div');
    lights.className = 'lights';
    lights.innerHTML = LIGHTS;
    dots.replaceWith(lights);
    const btn = Object.fromEntries([...lights.children].map((b) => [b.dataset.size, b]));
    const sum = document.createElement('span');
    sum.className = 'win-sum';
    sum.textContent = summaryOf(win);
    lights.after(sum);

    let size = 'normal';
    const mark = (s) => { size = s; for (const [k, b] of Object.entries(btn)) b.setAttribute('aria-pressed', String(k === s)); };

    // Collapse to the title bar (with its summary) or open back up, animating from the current height.
    let anim = null;
    const collapse = (on, instant = false) => {
      const from = win.getBoundingClientRect().height;
      anim?.cancel();
      win.classList.toggle('minimized', on);
      if (instant || prefersReducedMotion()) return;
      win.style.setProperty('--chrome-h', `${chrome.offsetHeight + 2}px`);
      const to = win.getBoundingClientRect().height;
      win.style.overflow = 'hidden';
      anim = win.animate({ height: [`${from}px`, `${to}px`] }, { duration: 480, easing: EASE });
      anim.onfinish = anim.oncancel = () => { win.style.overflow = ''; anim = null; };
    };

    // Lift the window out of the page. A placeholder keeps its spot so nothing below moves; the
    // window is as tall as its content (up to the screen) and centred, and shows its extra detail.
    let ph = null, backdrop = null, busy = false;
    const box = (r) => ({ top: `${r.top}px`, left: `${r.left}px`, width: `${r.width}px`, height: `${r.height}px` });
    const fly = (from, to) => win.animate([box(from), box(to)], { duration: 460, easing: EASE });
    const place = () => {
      win.style.top = '';
      if (matchMedia('(max-width:680px)').matches) return;
      win.style.top = `${Math.max(16, (innerHeight - win.offsetHeight) / 2)}px`;
    };
    const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); setSize('normal'); } };

    const maximize = async () => {
      busy = true;
      addMore(win, await journeyItems());
      if (maxed && maxed !== win) maxed.dispatchEvent(new CustomEvent('win:normal', { detail: { instant: true } }));
      const from = win.getBoundingClientRect(); // from the collapsed bar if it was minimized
      if (win.classList.contains('minimized')) collapse(false, true);
      const y = scrollY; // scroll anchoring would otherwise follow the window as it leaves the page
      ph = document.createElement('div');
      ph.style.height = `${win.getBoundingClientRect().height}px`;
      ph.style.marginBottom = getComputedStyle(win).marginBottom;
      backdrop = document.createElement('div');
      backdrop.className = 'win-backdrop';
      backdrop.addEventListener('click', () => setSize('normal'));
      win.before(ph, backdrop);
      win.classList.add('maximized');
      place();
      document.documentElement.classList.add('win-lock');
      if (scrollY !== y) scrollTo({ top: y, behavior: 'instant' });
      document.addEventListener('keydown', onKey);
      addEventListener('resize', place);
      maxed = win;
      if (prefersReducedMotion()) { busy = false; return; }
      fly(from, win.getBoundingClientRect()).onfinish = () => { busy = false; };
    };

    const unmaximize = (instant, then = () => {}) => {
      const done = () => {
        const y = scrollY;
        win.getAnimations().forEach((a) => a.cancel());
        win.classList.remove('maximized');
        win.style.top = '';
        win.scrollTop = 0;
        ph.remove(); backdrop.remove(); ph = backdrop = null;
        document.documentElement.classList.remove('win-lock');
        if (scrollY !== y) scrollTo({ top: y, behavior: 'instant' });
        document.removeEventListener('keydown', onKey);
        removeEventListener('resize', place);
        if (maxed === win) maxed = null;
        busy = false;
        then();
      };
      if (instant || prefersReducedMotion()) { done(); return; }
      busy = true;
      backdrop.animate({ opacity: [1, 0] }, { duration: 460, easing: EASE, fill: 'forwards' });
      const a = fly(win.getBoundingClientRect(), ph.getBoundingClientRect());
      a.effect.updateTiming({ fill: 'forwards' });
      a.onfinish = done;
    };

    function setSize(to, instant = false) {
      if (to === size || (busy && !instant)) return;
      const from = size;
      mark(to);
      if (to === 'max') { maximize(); return; }
      if (from === 'max') { unmaximize(instant, () => { if (to === 'min') collapse(true, instant); }); return; }
      collapse(to === 'min', instant);
    }

    lights.addEventListener('click', (e) => { const b = e.target.closest('.light'); if (b) setSize(b.dataset.size); });

    const toMax = () => setSize('max');
    capLists(win, toMax);
    let capQueued = false;
    new MutationObserver(() => {
      if (capQueued) return;
      capQueued = true;
      requestAnimationFrame(() => { capQueued = false; capLists(win, toMax); });
    }).observe(win, { childList: true, subtree: true });
    win.addEventListener('win:normal', (e) => setSize('normal', e.detail?.instant));
  });

  // Leaving the About panel puts a maximized window back first.
  addEventListener('hashchange', () => maxed?.dispatchEvent(new CustomEvent('win:normal', { detail: { instant: true } })));
  // Warm the Journey data so the first maximize has its extra detail at once.
  (window.requestIdleCallback || setTimeout)(() => journeyItems());
}

function initRoleCycle() {
  const strip = document.querySelector('#panel-about .status-strip span');
  if (!strip || !/^Mode/.test(strip.textContent)) return;
  strip.innerHTML = 'Mode // <span class="role-swap">ml-researcher</span>';
  const swap = strip.querySelector('.role-swap');
  let i = 0;
  setInterval(() => {
    if (document.hidden || prefersReducedMotion() || document.getElementById('panel-about').hidden) return;
    i = (i + 1) % ROLES.length;
    swap.animate({ opacity: [1, 0], transform: ['translateY(0)', 'translateY(-6px)'] }, { duration: 220, easing: 'ease-in' }).onfinish = () => {
      swap.textContent = ROLES[i];
      swap.animate({ opacity: [0, 1], transform: ['translateY(6px)', 'translateY(0)'] }, { duration: 320, easing: EASE });
    };
  }, 2800);
}

function initUptime() {
  const el = document.getElementById('uptime');
  if (!el) return;
  const t0 = Date.now();
  const pad = (n) => String(n).padStart(2, '0');
  const render = () => { const s = Math.floor((Date.now() - t0) / 1000); el.textContent = `${pad(Math.floor(s / 60))}:${pad(s % 60)}`; };
  setInterval(() => { if (!document.hidden) render(); }, 1000);
}

export function initAboutMotion() {
  const panel = document.getElementById('panel-about');
  if (!panel) return;
  const targets = panel.querySelectorAll('.info-tower, .deck, .deck-card, .about-extra, .explore-btn');
  targets.forEach((el, i) => { el.classList.add('reveal', 'about-live'); el.style.setProperty('--i', String(i % 4)); });
  reveal(targets);
  panel.addEventListener('transitionend', (e) => {
    if (e.target.classList?.contains('about-live') && e.propertyName === 'opacity') e.target.style.transitionDelay = '0ms';
  });
  panel.querySelectorAll(TILT_SELECTOR).forEach((el) => el.classList.add('tilt'));
  initTilt(panel);
  initWindows(panel);
  initRoleCycle();
  initUptime();
}
