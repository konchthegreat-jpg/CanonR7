/* Mechanics — a working R7 model: lens slider, flash pop, articulating screen.
   Orbit is deliberately limited so the model stays the subject. */

import * as THREE from 'three';
import { createStage, runLoop, limitedOrbit, buildR7 } from './kit.js';
import { CanonScreen } from './canonscreen.js';
import { REDUCED, paintRange } from '../shell.js';

export function initMechanics() {
  const canvas = document.getElementById('gl');
  const { renderer, scene, camera } = createStage(canvas, { fov: 38, far: 60 });
  scene.fog = new THREE.Fog(0x171b1d, 9, 22);

  scene.add(new THREE.AmbientLight(0x93a2a8, 0.5));
  const key = new THREE.DirectionalLight(0xfff2df, 2.6);
  key.position.set(2.5, 3.5, 2.5);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xd83d4d, 1.2);
  rim.position.set(-3.5, 1, -2.5);
  scene.add(rim);
  const nvLight = new THREE.DirectionalLight(0x76b900, 0.35);
  nvLight.position.set(0, -2, 1);
  scene.add(nvLight);

  /* pedestal */
  const pedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(1.7, 2, 0.14, 64),
    new THREE.MeshStandardMaterial({ color: 0x20272a, roughness: 0.4, metalness: 0.6 })
  );
  pedestal.position.y = -1.05;
  scene.add(pedestal);
  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(1.72, 0.008, 8, 90),
    new THREE.MeshBasicMaterial({ color: 0xd83d4d, transparent: true, opacity: 0.6 })
  );
  halo.rotation.x = Math.PI / 2;
  halo.position.y = -0.97;
  scene.add(halo);

  const screen = new CanonScreen();
  const { group: r7, parts } = buildR7({ withLens: true, screen });
  scene.add(r7);
  r7.rotation.y = -0.5;

  camera.position.set(2.6, 1.3, 3.2);
  const orbit = limitedOrbit(camera, renderer.domElement, {
    min: 2.1, max: 5,
    minPolar: Math.PI * 0.3, maxPolar: Math.PI * 0.58,
    minAz: -Math.PI * 0.55, maxAz: Math.PI * 0.55
  });
  orbit.target.set(0, 0.1, 0.2);

  /* ----- controls wiring ----- */
  const lensRange = document.getElementById('lens-range');
  const focalOut = document.getElementById('focal-readout');
  const flashSeg = document.getElementById('flash-seg');
  const lcdSeg = document.getElementById('lcd-seg');
  paintRange(lensRange);

  /* lens extension: zoom ring rotation + barrel slide */
  const zoomRing = parts.lens.children[1];
  const focusRing = parts.lens.children[2];
  const frontRim = parts.lens.children[3];
  const glassEl = parts.lens.children[4];

  function setFocal(mm) {
    const t = (mm - 18) / (150 - 18);
    const ext = 0.02 + t * 0.3;
    zoomRing.position.z = 0.74 / 2 + 0.33 + ext * 0.55;
    frontRim.position.z = 0.74 / 2 + 0.62 + ext * 1.15;
    glassEl.position.z = 0.74 / 2 + 0.62 + ext * 1.15;
    focalOut.textContent = String(mm).padStart(3, '0') + ' mm';
    orbit.target.z = 0.2 + ext * 0.35;
  }
  lensRange.addEventListener('input', () => setFocal(+lensRange.value));
  setFocal(18);

  /* flash pop */
  const flashHead = parts.flash.children[1];
  const flashFace = parts.flash.children[2];
  let flashUp = 0; // 0..1 animated
  function setFlash(up) {
    flashHead.visible = up;
    flashFace.visible = up;
    [...flashSeg.querySelectorAll('button')].forEach((b) =>
      b.setAttribute('aria-pressed', String((b.dataset.v === 'up') === up)));
  }
  flashSeg.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) setFlash(b.dataset.v === 'up');
  });

  /* LCD pivot */
  const lcdPivot = parts.lcd.children[1];
  function setLCD(deg) {
    lcdPivot.rotation.y = -deg * Math.PI / 180;
    [...lcdSeg.querySelectorAll('button')].forEach((b) =>
      b.setAttribute('aria-pressed', String(+b.dataset.deg === deg)));
  }
  lcdSeg.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) setLCD(+b.dataset.deg);
  });

  /* shutter demo — screen blinks to a capture then returns */
  const shutterBtn = document.getElementById('demo-shutter');
  shutterBtn.addEventListener('click', () => {
    screen.draw({ shutter: '1/1000', aperture: 'F4.0', iso: '200' });
    setTimeout(() => screen.draw({ shutter: '1/250', aperture: 'F5.6', iso: '400' }), 550);
  });

  return runLoop((dt, t) => {
    orbit.update();
    /* flash spring */
    const targetFlash = flashHead.visible ? 1 : 0;
    flashUp += ((targetFlash ? 0.42 : -0.02) - flashUp) * (REDUCED ? 1 : 0.14);
    const bounce = targetFlash ? Math.max(0, Math.sin(t * 10) * 0.02 * (1 - flashUp)) : 0;
    flashHead.position.y = 0.66 + flashUp * 0.24 + bounce;
    flashFace.position.y = flashHead.position.y;

    parts.lcd.position.y = Math.sin(t * 0.6) * 0.004;
    r7.position.y = Math.sin(t * 0.8) * 0.012 + 0.02;
    halo.material.opacity = 0.45 + Math.sin(t * 1.6) * 0.18;

    renderer.render(scene, camera);
  });
}
