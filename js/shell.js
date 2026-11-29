/* PROJECT REBEL — shared shell: loader, shutter transitions, reveal, scroll-reactive type */

export const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Loader ---------- */
export function initLoader(label = 'Calibrating') {
  const loader = document.getElementById('loader');
  if (!loader) return { done: () => {} };
  const bar = loader.querySelector('.bar i');
  const word = loader.querySelector('.word');
  if (word) word.textContent = label;
  let p = 0;
  const tick = setInterval(() => {
    p = Math.min(96, p + 6 + Math.random() * 12);
    if (bar) bar.style.width = p + '%';
  }, 120);
  return {
    done() {
      clearInterval(tick);
      if (bar) bar.style.width = '100%';
      setTimeout(() => loader.classList.add('done'), 220);
    }
  };
}

/* ---------- Shutter page transition ---------- */
export function initTransitions() {
  const shutter = document.createElement('div');
  shutter.className = 'shutter';
  shutter.setAttribute('aria-hidden', 'true');
  shutter.innerHTML = '<div class="iris"></div>';
  document.body.appendChild(shutter);

  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href$=".html"]');
    if (!a || a.target === '_blank' || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const url = a.getAttribute('href');
    if (new URL(url, location.href).href === location.href) return;
    e.preventDefault();
    shutter.classList.add('closing');
    document.body.classList.add('leaving');
    setTimeout(() => { location.href = url; }, REDUCED ? 60 : 560);
  });

  window.addEventListener('pageshow', () => {
    shutter.classList.remove('closing');
    document.body.classList.remove('leaving');
  });
}

/* ---------- Reveal on scroll ---------- */
export function initReveals() {
  const els = document.querySelectorAll('.reveal');
  if (REDUCED) { els.forEach((el) => el.classList.add('in')); return; }
  const io = new IntersectionObserver((entries) => {
    for (const en of entries) if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
  }, { threshold: 0.18, rootMargin: '0px 0px -8% 0px' });
  els.forEach((el) => io.observe(el));
}

/* ---------- Scroll-reactive body text ----------
   Variable weight + letter-spacing respond to scroll velocity,
   settling back to rest like a damped spring. */
export function initReactiveText() {
  const els = document.querySelectorAll('[data-react]');
  if (!els.length || REDUCED) return;
  let lastY = scrollY;
  let vel = 0;
  let w = 400;

  addEventListener('scroll', () => {
    const y = scrollY;
    vel = vel * 0.82 + (y - lastY) * 0.18;
    lastY = y;
  }, { passive: true });

  (function raf() {
    vel *= 0.9;
    const target = 400 + Math.min(220, Math.abs(vel) * 14);
    w += (target - w) * 0.1;
    const skew = Math.max(-1.1, Math.min(1.1, vel * 0.006));
    for (const el of els) {
      el.style.fontVariationSettings = `'wght' ${w.toFixed(0)}`;
      el.style.transform = `skewX(${skew.toFixed(2)}deg)`;
      el.style.letterSpacing = `${(0.002 + Math.min(0.02, Math.abs(vel) * 0.0006)).toFixed(3)}em`;
    }
    requestAnimationFrame(raf);
  })();
}

/* ---------- Spec spine (red streak chaining the phases) ---------- */
export function initSpine() {
  const wrap = document.querySelector('.spine-wrap');
  if (!wrap) return;
  const spine = wrap.querySelector('.spine');
  const fill = spine.querySelector('.fill');
  const pulse = spine.querySelector('.pulse');
  let visible = false;

  new IntersectionObserver(([en]) => { visible = en.isIntersecting; }, { rootMargin: '20% 0px' }).observe(wrap);

  function update() {
    if (!visible) return;
    const r = wrap.getBoundingClientRect();
    const total = r.height - innerHeight;
    const p = Math.max(0, Math.min(1, -r.top / (total > 0 ? total : 1)));
    fill.style.height = (p * 100).toFixed(2) + '%';
    pulse.style.top = (p * 100).toFixed(2) + '%';
    pulse.style.opacity = p > 0.005 && p < 0.995 ? '1' : '0';
  }
  addEventListener('scroll', update, { passive: true });
  addEventListener('resize', update);
  update();
}

/* ---------- Range fill helper ---------- */
export function paintRange(input) {
  const set = () => {
    const p = ((input.value - input.min) / (input.max - input.min)) * 100;
    input.style.setProperty('--fill', p + '%');
  };
  input.addEventListener('input', set);
  set();
}

/* ---------- Boot ---------- */
export function initShell(loaderLabel) {
  const load = initLoader(loaderLabel);
  initTransitions();
  initReveals();
  initReactiveText();
  initSpine();
  const finish = () => load.done();
  if (document.readyState === 'complete') requestAnimationFrame(finish);
  else addEventListener('load', finish);
}
