/* Teardown — the full R7, exploded and labeled. Scroll or slider drives
   the explosion; callout labels track their anchors in screen space. */

import * as THREE from 'three';
import { createStage, runLoop, scrollProgress, limitedOrbit, buildR7 } from './kit.js';

const LABELS = [
  { part: 'lens',    name: 'RF-S18–150mm',        sub: '11 elements · STM',     at: new THREE.Vector3(0, 0.3, 1.1) },
  { part: 'mount',   name: 'RF mount',            sub: '18 mm flange · 12 pins', at: new THREE.Vector3(0, 0.25, 0.35) },
  { part: 'sensor',  name: 'CMOS AF II sensor',   sub: '32.5 MP · IBIS 7 stops', at: new THREE.Vector3(0, 0.18, 0.2) },
  { part: 'shutter', name: 'Focal-plane shutter', sub: '1/8000 · flash X-sync',  at: new THREE.Vector3(0, 0.2, 0.15) },
  { part: 'pcb',     name: 'DIGIC X main board',  sub: 'image processor',        at: new THREE.Vector3(0.2, 0.18, 0) },
  { part: 'evf',     name: 'OLED EVF',            sub: '2.36 M-dot · 120 fps',   at: new THREE.Vector3(0.1, 0.18, -0.2) },
  { part: 'flash',   name: 'Built-in flash',      sub: 'GN 12 · pop-up',         at: new THREE.Vector3(-0.3, 0.25, 0) },
  { part: 'topPlate',name: 'Mode & rec dials',    sub: 'hot shoe · REC lamp',    at: new THREE.Vector3(0.3, 0.2, -0.1) },
  { part: 'lcd',     name: 'Vari-angle LCD',      sub: '3.0″ · 1.62 M-dot',      at: new THREE.Vector3(-0.3, 0, -0.2) },
  { part: 'grip',    name: 'Grip module',         sub: 'shutter + front dial',   at: new THREE.Vector3(0.3, 0, 0.2) },
  { part: 'battery', name: 'LP-E6NH battery',     sub: '≈660 shots',             at: new THREE.Vector3(0.3, -0.1, -0.1) },
  { part: 'sd',      name: 'Dual UHS-II SD',      sub: 'slots 1 & 2',            at: new THREE.Vector3(-0.3, -0.15, -0.1) },
  { part: 'base',    name: 'Base plate',          sub: '1/4″-20 tripod socket',  at: new THREE.Vector3(0, -0.2, 0.05) },
  { part: 'chassis', name: 'Magnesium chassis',   sub: 'sealed, 612 g',          at: new THREE.Vector3(0, -0.25, 0) }
];

export function initTeardown() {
  const canvas = document.getElementById('gl');
  const track = document.getElementById('teardown-track');
  const layer = document.getElementById('label-layer');
  const slider = document.getElementById('explode-range');
  const readout = document.getElementById('explode-readout');

  const { renderer, scene, camera } = createStage(canvas, { fov: 40, far: 80 });
  scene.fog = new THREE.Fog(0x171b1d, 10, 26);

  scene.add(new THREE.AmbientLight(0x93a2a8, 0.55));
  const key = new THREE.DirectionalLight(0xfff2df, 2.4);
  key.position.set(3, 4, 3);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xd83d4d, 1.3);
  rim.position.set(-4, 1, -3);
  scene.add(rim);
  const under = new THREE.DirectionalLight(0x76b900, 0.25);
  under.position.set(0, -3, 2);
  scene.add(under);

  const { group: r7, parts } = buildR7({ withLens: true });
  r7.scale.setScalar(0.92);
  scene.add(r7);

  /* label DOM */
  const callouts = LABELS.map((def, i) => {
    const el = document.createElement('div');
    el.className = 'callout';
    el.innerHTML = `<div class="dot"></div><div class="tag">${def.name}<small>${def.sub}</small></div>`;
    layer.appendChild(el);
    return { def, el, anchor: parts[def.part].localToWorld.bind(parts[def.part]) };
  });

  camera.position.set(3.1, 1.7, 4.2);
  const orbit = limitedOrbit(camera, renderer.domElement, {
    min: 2.6, max: 8,
    minPolar: Math.PI * 0.24, maxPolar: Math.PI * 0.66,
    minAz: -Math.PI * 0.7, maxAz: Math.PI * 0.7
  });
  orbit.target.set(0, 0.1, 0.4);
  orbit.addEventListener('start', () => { orbit.userData.userGrabbed = true; });

  const prog = scrollProgress(track, 0.1);
  let manual = -1; // slider override, cleared by scroll so scroll retakes control
  slider.addEventListener('input', () => {
    manual = +slider.value / 100;
    readout.textContent = slider.value + '%';
  });
  addEventListener('scroll', () => { manual = -1; }, { passive: true });

  const rest = new THREE.Vector3();
  let labelsOn = true;

  function updateLabels(explodeF) {
    const show = labelsOn && explodeF > 0.16;
    for (const c of callouts) {
      const partGroup = parts[c.def.part];
      const world = c.def.at.clone().applyMatrix4(partGroup.matrixWorld);
      const v = world.clone().project(camera);
      const behind = v.z > 1;
      const x = (v.x * 0.5 + 0.5) * innerWidth;
      const y = (-v.y * 0.5 + 0.5) * innerHeight;
      c.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
      c.el.classList.toggle('hidden', !show || behind);
    }
  }
  document.getElementById('labels-seg').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    labelsOn = b.dataset.v === 'on';
    [...b.parentElement.querySelectorAll('button')].forEach((x) =>
      x.setAttribute('aria-pressed', String(x === b)));
  });

  return runLoop(() => {
    const p = prog.tick();
    const explodeF = manual >= 0 ? manual : p;
    slider.value = Math.round(explodeF * 100);
    readout.textContent = Math.round(explodeF * 100) + '%';

    for (const [name, partGroup] of Object.entries(parts)) {
      const off = partGroup.userData.explode.clone().multiplyScalar(explodeF * 2.4);
      partGroup.position.copy(off);
    }
    /* gentle idle float + slow auto-spin until the user grabs it */
    if (!orbit.userData.userGrabbed) r7.rotation.y = Math.sin(p * Math.PI) * 0.9;
    r7.position.y = Math.sin(performance.now() / 1400) * 0.03;
    orbit.target.z = 0.4 + explodeF * 0.8;
    orbit.update();

    r7.updateMatrixWorld(true);
    updateLabels(explodeF);

    renderer.render(scene, camera);
  });
}
