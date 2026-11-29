/* Expedition — golden hour on the summit. First person: look around, peek
   into the R7, take photos that appear on the articulating screen (5 s)
   and in the EVF (3 s), then delete themselves. */

import * as THREE from 'three';
import { createStage, runLoop, buildTerrain, buildSky, buildTripod, buildR7, summitHeight } from './kit.js';
import { CanonScreen } from './canonscreen.js';
import { REDUCED } from '../shell.js';

export function initExpedition() {
  const canvas = document.getElementById('gl');
  const { renderer, scene, camera } = createStage(canvas, { fov: 66, far: 400 });
  scene.fog = new THREE.FogExp2(0x3a3a38, 0.016);

  /* world */
  const sky = buildSky(0x101a22, 0x4a5a63, 0xd08a4a);
  scene.add(sky);
  const SIZE = 90, PEAK = 8;
  const terrain = buildTerrain({ size: SIZE, seg: 210, peak: PEAK });
  scene.add(terrain);

  const sun = new THREE.Mesh(new THREE.SphereGeometry(3, 24, 24), new THREE.MeshBasicMaterial({ color: 0xffca7a }));
  sun.position.set(-34, 12, -70);
  scene.add(sun);
  const sunLight = new THREE.DirectionalLight(0xffb060, 2.6);
  sunLight.position.copy(sun.position).normalize().multiplyScalar(10);
  scene.add(sunLight);
  scene.add(new THREE.HemisphereLight(0x7f97a2, 0x3a2f22, 0.7));

  /* dust motes in the light */
  const dustGeo = new THREE.BufferGeometry();
  const dustN = 160;
  const dustPos = new Float32Array(dustN * 3);
  for (let i = 0; i < dustN; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * 24;
    dustPos[i * 3 + 1] = Math.random() * 6 + 1;
    dustPos[i * 3 + 2] = (Math.random() - 0.5) * 24;
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0xffd9a0, size: 0.045, transparent: true, opacity: 0.5, depthWrite: false }));
  scene.add(dust);

  /* the rig on the summit */
  const tripod = buildTripod(0.62);
  tripod.position.y = summitHeight(0, 0, SIZE, PEAK) + 0.86;
  scene.add(tripod);

  const screen = new CanonScreen();
  const { group: r7 } = buildR7({ withLens: true, screen });
  r7.position.y = 0.95;
  r7.rotation.y = Math.PI; /* lens faces the vista (−Z) */
  r7.scale.setScalar(0.5);
  tripod.add(r7);

  /* first-person stand point, facing the rig */
  const eye = new THREE.Vector3(1.6, summitHeight(1.6, 1.4, SIZE, PEAK) + 1.58, 1.4);
  let yaw = Math.PI * 1.02;
  let yawVel = 0;

  /* EVF camera (lens POV) + its own renderer */
  const evfCanvas = document.getElementById('evf-canvas');
  const evfRenderer = new THREE.WebGLRenderer({ canvas: evfCanvas, antialias: true, preserveDrawingBuffer: true });
  evfRenderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  evfRenderer.toneMapping = THREE.ACESFilmicToneMapping;
  evfRenderer.outputColorSpace = THREE.SRGBColorSpace;
  const evfCamera = new THREE.PerspectiveCamera(30, 1.5, 0.1, 400);
  evfCamera.position.set(0, 0, 0);
  tripod.add(evfCamera);
  evfCamera.position.set(0, 0.97, 0.62);
  evfCamera.lookAt(new THREE.Vector3(0, 0.85, -20).add(tripod.position));

  /* ----- state machine for peek / capture ----- */
  const evf = document.getElementById('evf');
  const evfPhotoSlot = document.getElementById('evf-photo');
  const hudState = document.getElementById('evf-state');
  const toast = document.getElementById('toast');
  const flashEl = document.getElementById('capture-flash');
  let peeking = false;
  let shotCount = 0;
  let cooldown = 0;
  let screenClearAt = 0;
  let evfClearAt = 0;

  function showToast(msg) {
    toast.textContent = msg;
    toast.classList.add('on');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => toast.classList.remove('on'), 2200);
  }

  function setPeek(on) {
    peeking = on;
    evf.classList.toggle('on', on);
    document.getElementById('peek-cta').style.display = on ? 'none' : '';
    hudState.textContent = 'LIVE';
    if (on) sizeEvf();
  }
  function sizeEvf() {
    const w = Math.min(innerWidth * 0.82, 1280);
    const h = Math.round(w / 1.5);
    evfRenderer.setSize(w, h, false);
  }
  addEventListener('resize', () => { if (peeking) sizeEvf(); });

  /* shutter sound — a tiny synthesized click */
  let audioCtx = null;
  function shutterSound() {
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      const t = audioCtx.currentTime;
      const noise = audioCtx.createBufferSource();
      const buf = audioCtx.createBuffer(1, 2400, audioCtx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
      noise.buffer = buf;
      const g = audioCtx.createGain();
      g.gain.setValueAtTime(0.25, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      noise.connect(g).connect(audioCtx.destination);
      noise.start(t);
    } catch { /* audio optional */ }
  }

  function capture() {
    if (!peeking || cooldown > 0) return;
    cooldown = 3;
    shotCount++;
    shutterSound();

    flashEl.classList.remove('go');
    void flashEl.offsetWidth;
    flashEl.classList.add('go');

    const data = evfCanvas.toDataURL('image/jpeg', 0.85);
    const img = new Image();
    img.onload = () => {
      screen.setPhoto(img, performance.now() + 5000);
      screenClearAt = performance.now() + 5000;
    };
    img.src = data;

    const slotImg = document.getElementById('evf-photo-img');
    slotImg.src = data;
    evfPhotoSlot.style.display = 'grid';
    evfClearAt = performance.now() + 3000;
    hudState.textContent = 'REC ▸ reviewing';
    document.getElementById('frame-count').textContent = String(shotCount).padStart(3, '0');

    showToast(`Frame ${String(shotCount).padStart(3, '0')} — screen 5 s, EVF 3 s, then it's gone.`);
  }

  document.getElementById('peek-btn').addEventListener('click', setPeek.bind(null, true));
  document.getElementById('evf-exit').addEventListener('click', () => setPeek(false));
  document.getElementById('shutter-release').addEventListener('click', capture);
  addEventListener('keydown', (e) => {
    if (e.key === 'e' || e.key === 'E') setPeek(!peeking);
    if (e.key === 'Escape') setPeek(false);
    if (e.code === 'Space' && peeking) { e.preventDefault(); capture(); }
  });

  /* ----- look controls: yaw only, drag or arrow keys ----- */
  let dragging = false, lastX = 0;
  canvas.addEventListener('pointerdown', (e) => { dragging = true; lastX = e.clientX; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    yawVel += (lastX - e.clientX) * 0.0021;
    lastX = e.clientX;
  });
  canvas.addEventListener('pointerup', () => { dragging = false; });
  addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') yawVel += 0.035;
    if (e.key === 'ArrowRight') yawVel -= 0.035;
  });

  let time = 0;
  return runLoop((dt) => {
    time += dt;
    if (cooldown > 0) cooldown -= dt;

    /* damped yaw */
    yawVel *= 0.92;
    yaw -= yawVel;
    if (REDUCED) yawVel = 0;

    if (evfClearAt && performance.now() > evfClearAt && evfPhotoSlot.style.display !== 'none') {
      evfPhotoSlot.style.display = 'none';
      hudState.textContent = 'LIVE';
      evfClearAt = 0;
    }
    if (screenClearAt && performance.now() > screenClearAt) {
      screen.clearPhoto();
      screenClearAt = 0;
    }

    if (!peeking) {
      const bob = REDUCED ? 0 : Math.sin(time * 1.4) * 0.012;
      camera.position.set(eye.x, eye.y + bob, eye.z);
      camera.lookAt(eye.x + Math.sin(yaw), eye.y + bob - 0.02, eye.z + Math.cos(yaw));
      renderer.render(scene, camera);
    } else {
      evfRenderer.render(scene, evfCamera);
    }

    dust.rotation.y = time * 0.01;
    dust.position.y = Math.sin(time * 0.4) * 0.15;
  });
}
