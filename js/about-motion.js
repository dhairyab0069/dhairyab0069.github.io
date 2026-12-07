// Foreground life for the About panel:
//  - sections and cards ease in on scroll (reveal)
//  - small cards lean toward the pointer in 3D
//  - each window has two working traffic lights: red minimizes the panel to its title
//    bar (and back), green maximizes it to fill the screen (and back; Esc also restores)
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

const LIGHTS = `<button type="button" class="light light-min" aria-label="Minimize panel" aria-expanded="true" title="Minimize"><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 6h6"/></svg></button>
  <button type="button" class="light light-max" aria-label="Maximize panel" aria-pressed="false" title="Maximize"><svg viewBox="0 0 12 12" aria-hidden="true"><path class="g-grow" d="M3 7V3h4M9 5v4H5"/><path class="g-shrink" d="M5.5 2.5v3h-3M6.5 9.5v-3h3"/></svg></button>`;

function initWindows(panel) {
  let maxed = null; // { win, restore(instant) } for the window that fills the screen, if any

  panel.querySelectorAll('.deck, .info-tower, .about-extra, .win').forEach((win) => {
    const chrome = win.querySelector(':scope > .chrome');
    const dots = chrome?.querySelector('.dots');
    if (!dots) return;
    const lights = document.createElement('div');
    lights.className = 'lights';
    lights.innerHTML = LIGHTS;
    dots.replaceWith(lights);
    const [minBtn, maxBtn] = lights.children;

    // Red: collapse to the title bar and back.
    let anim = null;
    const minimize = (on, instant = false) => {
      const from = win.getBoundingClientRect().height; // the current on-screen value, even mid-animation
      anim?.cancel();
      win.classList.toggle('minimized', on);
      minBtn.setAttribute('aria-expanded', String(!on));
      minBtn.setAttribute('aria-label', on ? 'Restore panel' : 'Minimize panel');
      minBtn.title = on ? 'Restore' : 'Minimize';
      if (instant || prefersReducedMotion()) return;
      win.style.setProperty('--chrome-h', `${chrome.offsetHeight + 2}px`);
      const to = win.getBoundingClientRect().height;
      win.style.overflow = 'hidden';
      anim = win.animate({ height: [`${from}px`, `${to}px`] }, { duration: 480, easing: EASE });
      anim.onfinish = anim.oncancel = () => { win.style.overflow = ''; anim = null; };
    };

    // Green: lift the window out of the page to fill the screen. A placeholder keeps its
    // spot so nothing below jumps, and restoring flies it back into that spot.
    let ph = null, backdrop = null, busy = false;
    const box = (r) => ({ top: `${r.top}px`, left: `${r.left}px`, width: `${r.width}px`, height: `${r.height}px` });
    const fly = (from, to) => win.animate([box(from), box(to)], { duration: 460, easing: EASE });
    const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); restore(); } };

    const maximize = () => {
      if (busy || ph) return;
      maxed?.restore(true);
      if (win.classList.contains('minimized')) minimize(false, true);
      const from = win.getBoundingClientRect();
      const y = scrollY; // scroll anchoring would otherwise follow the window as it leaves the page
      ph = document.createElement('div');
      ph.style.height = `${from.height}px`;
      ph.style.marginBottom = getComputedStyle(win).marginBottom;
      backdrop = document.createElement('div');
      backdrop.className = 'win-backdrop';
      backdrop.addEventListener('click', () => restore());
      win.before(ph, backdrop);
      win.classList.add('maximized');
      document.documentElement.classList.add('win-lock');
      if (scrollY !== y) scrollTo({ top: y, behavior: 'instant' });
      maxBtn.setAttribute('aria-pressed', 'true');
      maxBtn.setAttribute('aria-label', 'Restore panel');
      maxBtn.title = 'Restore';
      document.addEventListener('keydown', onKey);
      maxed = { win, restore };
      maxBtn.focus({ preventScroll: true });
      if (prefersReducedMotion()) return;
      busy = true;
      fly(from, win.getBoundingClientRect()).onfinish = () => { busy = false; };
    };

    function restore(instant = false) {
      if (!ph || (busy && !instant)) return;
      const done = () => {
        const y = scrollY;
        win.getAnimations().forEach((a) => a.cancel());
        win.classList.remove('maximized');
        ph.remove(); backdrop.remove(); ph = backdrop = null;
        document.documentElement.classList.remove('win-lock');
        if (scrollY !== y) scrollTo({ top: y, behavior: 'instant' });
        maxBtn.setAttribute('aria-pressed', 'false');
        maxBtn.setAttribute('aria-label', 'Maximize panel');
        maxBtn.title = 'Maximize';
        document.removeEventListener('keydown', onKey);
        if (maxed?.win === win) maxed = null;
        busy = false;
      };
      if (instant || prefersReducedMotion()) { done(); return; }
      busy = true;
      win.scrollTop = 0;
      backdrop.animate({ opacity: [1, 0] }, { duration: 460, easing: EASE, fill: 'forwards' });
      const a = fly(win.getBoundingClientRect(), ph.getBoundingClientRect());
      a.effect.updateTiming({ fill: 'forwards' });
      a.onfinish = done;
    }

    const toggleMax = () => (ph ? restore() : maximize());
    minBtn.addEventListener('click', () => (ph ? restore() : minimize(!win.classList.contains('minimized'))));
    maxBtn.addEventListener('click', toggleMax);
    chrome.querySelector('.titlebar')?.addEventListener('dblclick', toggleMax);
  });

  // Leaving the About panel puts a maximized window back first.
  addEventListener('hashchange', () => maxed?.restore(true));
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
