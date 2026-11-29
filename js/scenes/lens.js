/* Phase 2 — RF-S18-150mm cutaway: glass path, aperture iris, focusing group.
   Scroll opens the cutaway, sweeps through the elements, and stops the iris down. */

import * as THREE from 'three';
import { createStage, runLoop, scrollProgress, mat, knurlTexture } from './kit.js';

export function initLensScene(canvas, track) {
  const { renderer, scene, camera } = createStage(canvas, { fov: 38 });
  const prog = scrollProgress(track);

  scene.add(new THREE.AmbientLight(0x93a2a8, 0.55));
  const key = new THREE.DirectionalLight(0xfff2df, 2.4);
  key.position.set(2.2, 3, 2.6);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xd83d4d, 1.1);
  rim.position.set(-3, 0.8, -2);
  scene.add(rim);

  const rig = new THREE.Group();
  scene.add(rig);

  /* Outer barrel, cut open on +Z side via clipping planes */
  const barrelLen = 2.4;
  const outer = new THREE.Mesh(
    new THREE.CylinderGeometry(0.72, 0.76, barrelLen, 64, 1, true),
    new THREE.MeshStandardMaterial({
      color: 0x2a3234, roughness: 0.45, metalness: 0.55,
      side: THREE.DoubleSide, bumpMap: knurlTexture(), bumpScale: 0.4
    })
  );
  outer.rotation.z = Math.PI / 2;
  rig.add(outer);

  /* Glass elements along X (light path) */
  const elements = [];
  const spec = [
    { r: 0.55, x: -1.05, front: true },   // front element (convex out)
    { r: 0.5, x: -0.55, front: false },   // concave
    { r: 0.42, x: 0.0, front: true },     // center
    { r: 0.4, x: 0.45, front: false },
    { r: 0.46, x: 0.95, front: true }     // rear group
  ];
  spec.forEach((s, i) => {
    const geo = new THREE.SphereGeometry(s.r, 40, 24, 0, Math.PI * 2, 0, Math.PI / 2.35);
    const g = new THREE.Mesh(geo, mat.glass);
    g.rotation.z = s.front ? Math.PI / 2 : -Math.PI / 2;
    g.position.x = s.x;
    rig.add(g);
    elements.push(g);
  });

  /* Aperture iris: 9 blades in a ring */
  const iris = new THREE.Group();
  iris.position.x = 0.22;
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0x14181a, metalness: 0.75, roughness: 0.3, side: THREE.DoubleSide });
  const bladeGeo = new THREE.CircleGeometry(0.46, 3);
  const blades = [];
  for (let i = 0; i < 9; i++) {
    const b = new THREE.Mesh(bladeGeo, bladeMat);
    const holder = new THREE.Group();
    holder.rotation.x = (i / 9) * Math.PI * 2;
    b.position.set(0, 0.3, 0);
    b.rotation.z = Math.PI;
    holder.add(b);
    iris.add(holder);
    blades.push(holder);
  }
  rig.add(iris);

  /* Baffles */
  for (const x of [-0.8, -0.3, 0.6]) {
    const baffle = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.03, 10, 48), mat.bodyDark);
    baffle.rotation.y = Math.PI / 2;
    baffle.position.x = x;
    rig.add(baffle);
  }

  /* Focus group slider */
  const focusGroup = elements[3];

  camera.position.set(0.4, 1.6, 4.2);

  return runLoop(() => {
    const p = prog.tick();
    /* reveal: cutaway opens + barrel slides */
    const open = Math.min(1, p / 0.3);
    outer.position.y = open * 0.55;
    const irisOpen = 1 - Math.min(1, Math.max(0, (p - 0.25) / 0.45));
    blades.forEach((h, i) => {
      h.children[0].position.y = 0.05 + irisOpen * 0.3;
      h.rotation.x = (i / 9) * Math.PI * 2 + (1 - irisOpen) * 0.35;
    });
    focusGroup.position.x = 0.45 - Math.sin(p * Math.PI) * 0.34;

    const angle = -0.5 + p * 1.3;
    const radius = 4.4 - p * 1.1;
    camera.position.set(Math.cos(angle) * radius * 0.9, 1.7 - p * 1.0, Math.sin(angle) * radius);
    camera.lookAt(0, 0, 0);
    rig.rotation.y = Math.sin(p * Math.PI * 2) * 0.12;

    renderer.render(scene, camera);
  });
}
