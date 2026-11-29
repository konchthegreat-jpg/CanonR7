/* Phase 1 — the 32.5 MP stacked sensor, assembled layer by layer on scroll. */

import * as THREE from 'three';
import { createStage, runLoop, scrollProgress, mat, C } from './kit.js';

export function initSensorScene(canvas, track) {
  const { renderer, scene, camera } = createStage(canvas, { fov: 36 });
  const prog = scrollProgress(track);

  scene.add(new THREE.AmbientLight(0x8fa0a6, 0.5));
  const key = new THREE.DirectionalLight(0xfff2df, 2.2);
  key.position.set(2.5, 3.5, 2);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xd83d4d, 1.4);
  rim.position.set(-3, 1.4, -2.4);
  scene.add(rim);
  const fill = new THREE.DirectionalLight(0x76b900, 0.5);
  fill.position.set(0, -2, 1);
  scene.add(fill);

  /* Layers of the stack, bottom → top */
  const stack = new THREE.Group();
  scene.add(stack);

  const layer = (geo, m, x, y, z) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    stack.add(mesh);
    return mesh;
  };

  /* heatsink fins */
  const sink = new THREE.Group();
  for (let i = 0; i < 7; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.03, 0.22), mat.steelDark);
    fin.position.set(0, 0, -0.66 + i * 0.22);
    sink.add(fin);
  }
  stack.add(sink);

  /* PCB with gold traces (canvas texture) */
  const pcbTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = '#14301c'; g.fillRect(0, 0, 512, 512);
    g.strokeStyle = 'rgba(215,183,123,.65)'; g.lineWidth = 3;
    for (let i = 0; i < 26; i++) {
      g.beginPath();
      const y0 = 20 + Math.random() * 470;
      g.moveTo(0, y0);
      for (let x = 0; x <= 512; x += 64) g.lineTo(x, y0 + (Math.random() - 0.5) * 60);
      g.stroke();
    }
    g.fillStyle = '#0c2413';
    for (let i = 0; i < 14; i++) g.fillRect(Math.random() * 460, Math.random() * 460, 30 + Math.random() * 50, 30 + Math.random() * 50);
    g.fillStyle = '#d7b77b';
    for (let i = 0; i < 40; i++) { g.beginPath(); g.arc(Math.random() * 512, Math.random() * 512, 3, 0, 7); g.fill(); }
    return new THREE.CanvasTexture(c);
  })();
  const pcb = layer(new THREE.BoxGeometry(1.7, 0.06, 1.7), new THREE.MeshStandardMaterial({ map: pcbTex, roughness: 0.45, metalness: 0.25 }), 0, -0.28, 0);

  /* IBIS unit */
  const ibis = layer(new THREE.CylinderGeometry(0.62, 0.62, 0.1, 6), mat.steelDark, 0, -0.16, 0);
  const coils = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.025, 10, 24), new THREE.MeshStandardMaterial({ color: 0xc9903f, metalness: 0.9, roughness: 0.35 }));
    coil.rotation.x = Math.PI / 2;
    coil.position.set(Math.cos(a) * 0.44, -0.1, Math.sin(a) * 0.44);
    coils.add(coil);
  }
  stack.add(coils);

  /* sensor glass + photosite plane */
  const photoTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#0a1f10'; g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 4) for (let x = 0; x < 256; x += 4) {
      g.fillStyle = `rgba(118,185,0,${0.25 + Math.random() * 0.75})`;
      g.fillRect(x + 1, y + 1, 2.4, 2.4);
    }
    return new THREE.CanvasTexture(c);
  })();
  const photoSites = layer(new THREE.PlaneGeometry(1.05, 0.7), new THREE.MeshStandardMaterial({ map: photoTex, emissiveMap: photoTex, emissive: 0x76b900, emissiveIntensity: 0.55, roughness: 0.12, metalness: 0.7 }), 0, 0.0, 0);
  photoSites.rotation.x = -Math.PI / 2;
  photoSites.rotation.z = Math.PI;
  photoSites.position.y = 0.02;

  const sensorGlass = layer(new THREE.BoxGeometry(1.16, 0.05, 0.8), new THREE.MeshPhysicalMaterial({ color: 0x86b8c2, transmission: 0.9, roughness: 0.03, thickness: 0.1, transparent: true }), 0, 0.08, 0);

  /* mount flange */
  const flange = layer(new THREE.TorusGeometry(0.62, 0.075, 14, 64), mat.steel, 0, 0.2, 0);
  flange.rotation.x = Math.PI / 2;

  const exploded = [
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, -0.55, 0.3),   // pcb
    new THREE.Vector3(0, -0.1, 0.15),   // ibis
    new THREE.Vector3(0, 0.02, 0),      // photosites
    new THREE.Vector3(0, 0.12, 0),      // glass
    new THREE.Vector3(0, 0.3, -0.2)     // flange
  ];
  const rest = [
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, -0.28, 0),
    new THREE.Vector3(0, -0.16, 0),
    new THREE.Vector3(0, 0.02, 0),
    new THREE.Vector3(0, 0.08, 0),
    new THREE.Vector3(0, 0.2, 0)
  ];
  const pieces = [stack.children[0], pcb, ibis, photoSites, sensorGlass, flange];

  camera.position.set(1.9, 1.5, 2.6);

  return runLoop(() => {
    const p = prog.tick();
    // 0–0.45: assemble; 0.45–1: hero orbit
    const a = Math.min(1, p / 0.45);
    const e = 1 - Math.pow(1 - a, 3);
    pieces.forEach((m, i) => {
      m.position.lerpVectors(exploded[i], rest[i], e);
    });
    const orbit = Math.max(0, (p - 0.45) / 0.55);
    const angle = 0.65 + orbit * 1.5;
    const radius = 3.4 - orbit * 0.7;
    camera.position.set(Math.cos(angle) * radius, 1.5 + orbit * 0.4 - a * 0.5, Math.sin(angle) * radius);
    camera.lookAt(0, 0, 0);
    stack.rotation.y = 0.2 + orbit * 0.6;
    mat.nv.emissiveIntensity = 0.7 + Math.sin(performance.now() / 400) * 0.25;

    renderer.render(scene, camera);
  });
}
