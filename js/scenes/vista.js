/* Phase 3 — the R7 on a tripod, surveying a mountain valley at golden hour.
   Scroll swings from a front portrait of the rig to an over-the-shoulder vista. */

import * as THREE from 'three';
import { createStage, runLoop, scrollProgress, buildTerrain, buildSky, buildTripod, buildR7, C } from './kit.js';

export function initVistaScene(canvas, track) {
  const { renderer, scene, camera } = createStage(canvas, { fov: 42, far: 500 });
  const prog = scrollProgress(track);

  scene.fog = new THREE.FogExp2(0x2a3136, 0.012);

  const sky = buildSky(0x0e151b, 0x41525c, 0xd08a4a);
  scene.add(sky);

  const terrain = buildTerrain({ size: 120, seg: 190, peak: 8 });
  terrain.position.y = -9;
  scene.add(terrain);

  /* rig */
  const rig = new THREE.Group();
  const tripod = buildTripod(0.62);
  const { group: cam } = buildR7({ withLens: true });
  cam.position.y = 0.78;
  cam.rotation.y = Math.PI;
  cam.scale.setScalar(0.5);
  tripod.add(cam);
  rig.add(tripod);
  scene.add(rig);

  const sun = new THREE.Mesh(
    new THREE.SphereGeometry(2.2, 24, 24),
    new THREE.MeshBasicMaterial({ color: 0xffca7a })
  );
  scene.add(sun);

  const sunLight = new THREE.DirectionalLight(0xffb060, 2.4);
  scene.add(sunLight);
  scene.add(new THREE.HemisphereLight(0x8fa6b0, 0x2a241c, 0.75));

  camera.position.set(0, 0.6, 3.4);

  return runLoop((dt, t) => {
    const p = prog.tick();

    /* golden-hour sun drifts up and warm */
    const sunAngle = 0.12 + p * 0.5;
    const sr = 60;
    sun.position.set(Math.cos(sunAngle) * -sr * 0.7, Math.sin(sunAngle) * sr * 0.5 - 6, -sr);
    sunLight.position.copy(sun.position).multiplyScalar(0.02);

    /* rig slowly pans with the scene as the shot moves */
    rig.rotation.y = -0.5 + p * 1.1;

    /* camera dolly: front 3/4 → orbit → over the shoulder */
    const angle = 2.4 - p * 2.1;
    const radius = 3.6 - p * 1.6;
    const height = 0.8 + Math.sin(p * Math.PI) * 1.4;
    camera.position.set(Math.cos(angle) * radius, height, Math.sin(angle) * radius);
    const look = new THREE.Vector3(0, 0.7 + p * 1.6, 0).lerp(new THREE.Vector3(-30, 2, -60), p * 0.55);
    camera.lookAt(look);

    renderer.render(scene, camera);
  });
}
