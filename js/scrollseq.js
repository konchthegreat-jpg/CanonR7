/* PROJECT REBEL — scroll-linked frame sequence engine.
   Scrubs a canvas through a preloaded image sequence with a
   critically-damped feel, and pauses work when off-screen. */

import { REDUCED } from './shell.js';

export function initFrameSequence({ canvas, track, count, srcAt, readout, scrub }) {
  const ctx = canvas.getContext('2d');
  const imgs = new Array(count);
  let loaded = 0;
  let ready = false;

  let target = 0;      // scroll-driven progress 0..1
  let current = 0;     // eased progress
  let visible = false;
  let settled = false;

  const dpr = Math.min(devicePixelRatio || 1, 2);

  function sizeCanvas() {
    const r = canvas.getBoundingClientRect();
    const w = Math.min(1600, Math.round(r.width * dpr));
    const h = Math.round(w * (r.height / Math.max(1, r.width)));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w; canvas.height = h;
      return true;
    }
    return false;
  }

  function drawCover(img) {
    const cw = canvas.width, ch = canvas.height;
    const iw = img.naturalWidth, ih = img.naturalHeight;
    const s = Math.max(cw / iw, ch / ih);
    const dw = iw * s, dh = ih * s;
    ctx.drawImage(img, (cw - dw) / 2, (ch - dh) / 2, dw, dh);
  }

  function draw() {
    const idx = Math.round(current * (count - 1));
    const img = imgs[Math.max(0, Math.min(count - 1, idx))];
    if (!img || !img.complete || !img.naturalWidth) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawCover(img);
    if (readout) readout.textContent = String(idx + 1).padStart(2, '0') + ' / ' + count;
    if (scrub) scrub.style.width = (current * 100).toFixed(1) + '%';
  }

  function computeTarget() {
    const r = track.getBoundingClientRect();
    const total = r.height - innerHeight;
    target = total > 0 ? Math.max(0, Math.min(1, -r.top / total)) : 0;
  }

  new IntersectionObserver(([en]) => { visible = en.isIntersecting; }, { rootMargin: '10% 0px' }).observe(track);

  addEventListener('scroll', () => { settled = false; computeTarget(); }, { passive: true });
  addEventListener('resize', () => { sizeCanvas(); settled = false; computeTarget(); }, { passive: true });

  function raf() {
    if (visible && !settled) {
      current += (target - current) * (REDUCED ? 1 : 0.14);
      if (Math.abs(target - current) < 0.0004) { current = target; settled = true; }
      draw();
    }
    requestAnimationFrame(raf);
  }

  // Preload, prioritizing early frames
  const order = [];
  for (let i = 0; i < count; i++) order.push(i);
  order.sort((a, b) => (Math.abs(a - 3) - Math.abs(b - 3)));

  function onLoad() {
    loaded++;
    if (loaded >= 6 && !ready) { ready = true; sizeCanvas(); computeTarget(); draw(); }
    if (loaded === count) { ready = true; sizeCanvas(); computeTarget(); draw(); }
  }
  for (const i of order) {
    const im = new Image();
    im.decoding = 'async';
    im.onload = im.onerror = onLoad;
    im.src = srcAt(i);
    imgs[i] = im;
  }

  sizeCanvas();
  computeTarget();
  draw();
  requestAnimationFrame(raf);

  return { draw };
}
