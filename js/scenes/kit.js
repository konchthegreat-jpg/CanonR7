/* PROJECT REBEL — Three.js kit: renderer helpers, environment, noise,
   terrain, and the parametric EOS R7 model shared by pages 2–4. */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/* ---------------- Scene bootstrap ---------------- */

export function createStage(canvas, { fov = 40, near = 0.1, far = 400 } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fov, 1, near, far);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.06).texture;

  const resize = () => {
    const w = canvas.clientWidth || canvas.parentElement.clientWidth;
    const h = canvas.clientHeight || canvas.parentElement.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(canvas.parentElement || canvas);
  resize();

  return { renderer, scene, camera };
}

/* Frame loop that pauses when tab hidden; returns a handle. */
export function runLoop(update) {
  let running = true;
  const clock = new THREE.Clock();
  function tick() {
    if (!running) return;
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    update(dt, t);
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
  document.addEventListener('visibilitychange', () => {
    running = !document.hidden;
    if (running) { clock.getDelta(); tick(); }
  });
  return { stop: () => { running = false; } };
}

/* Scroll progress (0..1) for a tall track element, with smoothing. */
export function scrollProgress(track, smoothing = 0.12) {
  const state = { p: 0, target: 0 };
  const measure = () => {
    const r = track.getBoundingClientRect();
    const total = r.height - innerHeight;
    state.target = total > 0 ? Math.max(0, Math.min(1, -r.top / total)) : 0;
  };
  addEventListener('scroll', measure, { passive: true });
  addEventListener('resize', measure);
  measure();
  state.tick = (red = REDUCED) => {
    state.p += (state.target - state.p) * (red ? 1 : smoothing);
    return state.p;
  };
  return state;
}

const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------------- Palette in 3D ---------------- */

export const C = {
  body: 0x232a2c,
  bodyDark: 0x14181a,
  grip: 0x1b2022,
  steel: 0x8f9ba0,
  steelDark: 0x556063,
  gold: 0xd7b77b,
  signal: 0xd83d4d,
  nv: 0x76b900,
  glass: 0x9fc6cf,
  pcb: 0x14301c,
  rock: 0x4a5457
};

export const mat = {
  body: new THREE.MeshStandardMaterial({ color: C.body, roughness: 0.55, metalness: 0.25 }),
  bodyDark: new THREE.MeshStandardMaterial({ color: C.bodyDark, roughness: 0.6, metalness: 0.3 }),
  grip: new THREE.MeshStandardMaterial({ color: C.grip, roughness: 0.92, metalness: 0.05 }),
  steel: new THREE.MeshStandardMaterial({ color: C.steel, roughness: 0.28, metalness: 0.9 }),
  steelDark: new THREE.MeshStandardMaterial({ color: C.steelDark, roughness: 0.4, metalness: 0.85 }),
  gold: new THREE.MeshStandardMaterial({ color: C.gold, roughness: 0.32, metalness: 0.9 }),
  signal: new THREE.MeshStandardMaterial({ color: C.signal, roughness: 0.4, metalness: 0.2, emissive: C.signal, emissiveIntensity: 0.25 }),
  nv: new THREE.MeshStandardMaterial({ color: C.nv, roughness: 0.35, emissive: C.nv, emissiveIntensity: 0.9 }),
  glass: new THREE.MeshPhysicalMaterial({ color: C.glass, roughness: 0.05, metalness: 0, transmission: 0.92, thickness: 0.25, ior: 1.52, transparent: true }),
  pcb: new THREE.MeshStandardMaterial({ color: C.pcb, roughness: 0.5, metalness: 0.2 }),
  screenDark: new THREE.MeshStandardMaterial({ color: 0x060807, roughness: 0.18, metalness: 0.4 })
};

/* Knurled ring texture for dials */
export function knurlTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 32;
  const g = c.getContext('2d');
  g.fillStyle = '#666'; g.fillRect(0, 0, 128, 32);
  for (let x = 0; x < 128; x += 4) {
    g.fillStyle = '#2c2c2c'; g.fillRect(x, 0, 2, 32);
    g.fillStyle = '#999'; g.fillRect(x + 2, 0, 1, 32);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(6, 1);
  return t;
}

/* ---------------- fBm noise ---------------- */

function hash(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return hash(xi, yi) * (1 - u) * (1 - v) + hash(xi + 1, yi) * u * (1 - v)
       + hash(xi, yi + 1) * (1 - u) * v + hash(xi + 1, yi + 1) * u * v;
}
export function fbm(x, y, oct = 5) {
  let a = 0.5, f = 1, s = 0;
  for (let i = 0; i < oct; i++) { s += a * vnoise(x * f, y * f); f *= 2.03; a *= 0.5; }
  return s;
}

/* ---------------- Rocky terrain ---------------- */

export function buildTerrain({ size = 90, seg = 200, peak = 7.5 } = {}) {
  const geo = new THREE.PlaneGeometry(size, size, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = [];
  const cLow = new THREE.Color(0x2b3335);
  const cMid = new THREE.Color(0x4a5457);
  const cHigh = new THREE.Color(0x8a9092);
  const cGold = new THREE.Color(0x9a825a);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const d = Math.hypot(x, z);
    // Ridged fBm mountains, flattened plateau at the summit
    let h = Math.pow(Math.max(0, 1 - d / (size * 0.55)), 1.6) * peak * 1.5;
    h += fbm(x * 0.09 + 10, z * 0.09 + 10) * 5.2 * Math.min(1, d / 9 + 0.25);
    const ridge = Math.abs(fbm(x * 0.16, z * 0.16) - 0.5) * 2;
    h += (1 - ridge) * 2.4 * Math.min(1, d / 7);
    // Summit plateau
    const plateau = Math.max(0, 1 - Math.max(0, d - 2.2) / 3.2);
    h = h * (1 - plateau * 0.55) + plateau * 0.55 * peak;
    pos.setY(i, h);

    const n = fbm(x * 0.4, z * 0.4);
    const c = cLow.clone().lerp(cMid, Math.min(1, h / 4 + n * 0.25));
    c.lerp(cHigh, Math.max(0, (h - 4.5) / 7));
    c.lerp(cGold, Math.max(0, Math.min(1, (h - 1.2) / 3)) * n * 0.55);
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0.02, flatShading: false }));
  return m;
}

export function summitHeight(x, z, size = 90, peak = 7.5) {
  const d = Math.hypot(x, z);
  let h = Math.pow(Math.max(0, 1 - d / (size * 0.55)), 1.6) * peak * 1.5;
  h += fbm(x * 0.09 + 10, z * 0.09 + 10) * 5.2 * Math.min(1, d / 9 + 0.25);
  const ridge = Math.abs(fbm(x * 0.16, z * 0.16) - 0.5) * 2;
  h += (1 - ridge) * 2.4 * Math.min(1, d / 7);
  const plateau = Math.max(0, 1 - Math.max(0, d - 2.2) / 3.2);
  return h * (1 - plateau * 0.55) + plateau * 0.55 * peak;
}

/* Sky dome with vertical gradient */
export function buildSky(topColor = 0x0d1216, midColor = 0x3a4a54, botColor = 0xc4854f) {
  const geo = new THREE.SphereGeometry(190, 32, 20);
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      top: { value: new THREE.Color(topColor) },
      mid: { value: new THREE.Color(midColor) },
      bot: { value: new THREE.Color(botColor) }
    },
    vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      uniform vec3 top; uniform vec3 mid; uniform vec3 bot; varying vec3 vP;
      void main(){
        float h = normalize(vP).y;
        vec3 c = h > 0.12 ? mix(mid, top, smoothstep(0.12, 0.85, h))
                          : mix(bot, mid, smoothstep(-0.25, 0.12, h));
        gl_FragColor = vec4(c, 1.0);
      }`
  });
  return new THREE.Mesh(geo, m);
}

/* ---------------- Parametric EOS R7 ---------------- */
/* Returns { group, parts } — every part carries a .userData.explode
   vector for the teardown page. Units: body ~1.32 × 0.95 × 0.74. */

export function buildR7({ withLens = true, screen = null } = {}) {
  const group = new THREE.Group();
  const parts = {};
  const part = (name, explode) => {
    const g = new THREE.Group();
    g.userData.explode = explode;
    parts[name] = g;
    group.add(g);
    return g;
  };

  const W = 1.32, H = 0.95, D = 0.74;
  const rBox = (w, h, d, r, m) => new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, r), m);

  /* --- chassis --- */
  const core = part('chassis', new THREE.Vector3(0, 0, -0.9));
  const chassis = rBox(W, H, D, 0.12, mat.body);
  chassis.castShadow = chassis.receiveShadow = true;
  core.add(chassis);

  const front = rBox(W * 0.98, H * 0.94, 0.06, 0.03, mat.bodyDark);
  front.position.set(0, 0.01, D / 2 + 0.015);
  core.add(front);

  /* --- grip --- */
  const grip = part('grip', new THREE.Vector3(0.75, 0.1, -0.35));
  const gripMesh = rBox(0.34, H * 0.96, D * 0.98, 0.14, mat.grip);
  gripMesh.position.set(W / 2 + 0.08, -0.02, 0.05);
  grip.add(gripMesh);
  const gripFront = rBox(0.3, 0.3, 0.1, 0.05, mat.grip);
  gripFront.position.set(W / 2 + 0.02, -0.12, D / 2 + 0.05);
  grip.add(gripFront);

  /* --- lens mount + red index --- */
  const mount = part('mount', new THREE.Vector3(0, 0, 1.15));
  const mountRing = new THREE.Mesh(new THREE.CylinderGeometry(0.255, 0.255, 0.06, 48, 1, true), mat.steel);
  mountRing.rotation.x = Math.PI / 2;
  mountRing.position.set(-0.12, 0.02, D / 2 + 0.05);
  mount.add(mountRing);
  const bayonet = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.022, 12, 48), mat.steel);
  bayonet.position.set(-0.12, 0.02, D / 2 + 0.06);
  mount.add(bayonet);
  const indexDot = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.02, 12), mat.signal);
  indexDot.rotation.x = Math.PI / 2;
  indexDot.position.set(-0.12, 0.02, D / 2 + 0.09);
  mount.add(indexDot);
  const contacts = new THREE.Group();
  for (let i = 0; i < 8; i++) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.03, 0.012), mat.gold);
    const a = (i / 8) * Math.PI * 1.4 + 0.4;
    c.position.set(-0.12 + Math.cos(a) * 0.19, 0.02 + Math.sin(a) * 0.19, D / 2 + 0.085);
    contacts.add(c);
  }
  mount.add(contacts);

  /* --- lens assembly --- */
  if (withLens) {
    const lens = part('lens', new THREE.Vector3(0, 0, 1.9));
    const lx = -0.12;
    const barrelBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.25, 0.16, 48), mat.bodyDark);
    barrelBase.rotation.x = Math.PI / 2;
    barrelBase.position.set(lx, 0.02, D / 2 + 0.16);
    lens.add(barrelBase);

    const zoomRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.265, 0.265, 0.17, 48),
      new THREE.MeshStandardMaterial({ color: 0x2a3234, roughness: 0.6, metalness: 0.4, bumpMap: knurlTexture(), bumpScale: 0.6 })
    );
    zoomRing.rotation.x = Math.PI / 2;
    zoomRing.position.set(lx, 0.02, D / 2 + 0.33);
    lens.add(zoomRing);

    const focusRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.25, 0.25, 0.13, 48),
      new THREE.MeshStandardMaterial({ color: 0x232b2d, roughness: 0.55, metalness: 0.45, bumpMap: knurlTexture(), bumpScale: 0.5 })
    );
    focusRing.rotation.x = Math.PI / 2;
    focusRing.position.set(lx, 0.02, D / 2 + 0.5);
    lens.add(focusRing);

    const frontRim = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.25, 0.09, 48), mat.bodyDark);
    frontRim.rotation.x = Math.PI / 2;
    frontRim.position.set(lx, 0.02, D / 2 + 0.62);
    lens.add(frontRim);

    const glassEl = new THREE.Mesh(new THREE.SphereGeometry(0.23, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2.6), mat.glass);
    glassEl.rotation.x = Math.PI / 2;
    glassEl.position.set(lx, 0.02, D / 2 + 0.62);
    lens.add(glassEl);
    const innerGlass = new THREE.Mesh(new THREE.SphereGeometry(0.17, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2.4), mat.glass);
    innerGlass.rotation.x = Math.PI;
    innerGlass.position.set(lx, 0.02, D / 2 + 0.4);
    lens.add(innerGlass);
  }

  /* --- EVF hump + eyecup --- */
  const evf = part('evf', new THREE.Vector3(0, 0.85, -0.5));
  const evfBlock = rBox(0.5, 0.3, 0.42, 0.07, mat.body);
  evfBlock.position.set(0.05, H / 2 + 0.12, -0.05);
  evf.add(evfBlock);
  const eyecup = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.07, 24, 1, true), mat.bodyDark);
  eyecup.rotation.x = Math.PI / 2;
  eyecup.position.set(0.05, H / 2 + 0.1, -D / 2 - 0.02);
  evf.add(eyecup);
  const evfEye = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.02, 24), new THREE.MeshStandardMaterial({ color: 0x0a0d0f, roughness: 0.2 }));
  evfEye.rotation.x = Math.PI / 2;
  evfEye.position.set(0.05, H / 2 + 0.1, -D / 2 - 0.06);
  evf.add(evfEye);

  /* --- flash --- */
  const flash = part('flash', new THREE.Vector3(0, 1.35, 0));
  const flashSocket = rBox(0.34, 0.1, 0.3, 0.03, mat.bodyDark);
  flashSocket.position.set(-0.32, H / 2 + 0.26, -0.02);
  flash.add(flashSocket);
  const flashHead = rBox(0.3, 0.22, 0.24, 0.04, mat.body);
  flashHead.position.set(-0.32, H / 2 + 0.42, -0.02);
  flashHead.visible = false;
  flash.add(flashHead);
  const flashFace = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.1), new THREE.MeshStandardMaterial({ color: 0xf5f2e8, emissive: 0xfff7d9, emissiveIntensity: 0.15, roughness: 0.3 }));
  flashFace.position.set(-0.32, H / 2 + 0.42, 0.105);
  flash.add(flashFace);

  /* --- top plate: dials, shutter, hot shoe --- */
  const top = part('topPlate', new THREE.Vector3(0.1, 1.0, -0.2));
  const plate = rBox(W * 0.9, 0.06, D * 0.9, 0.03, mat.body);
  plate.position.set(0, H / 2 + 0.02, 0);
  top.add(plate);

  const modeDial = new THREE.Mesh(
    new THREE.CylinderGeometry(0.13, 0.13, 0.07, 32),
    new THREE.MeshStandardMaterial({ color: 0x2a3234, roughness: 0.5, metalness: 0.5, bumpMap: knurlTexture(), bumpScale: 0.7 })
  );
  modeDial.position.set(-0.48, H / 2 + 0.09, -0.16);
  top.add(modeDial);
  const modeCap = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.015, 32), mat.steel);
  modeCap.position.set(-0.48, H / 2 + 0.13, -0.16);
  top.add(modeCap);

  const recDial = modeDial.clone();
  recDial.scale.set(0.78, 0.9, 0.78);
  recDial.position.set(-0.48, H / 2 + 0.09, 0.18);
  top.add(recDial);

  const shutterBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.045, 20), mat.bodyDark);
  shutterBtn.position.set(0.42, H / 2 + 0.07, -0.18);
  top.add(shutterBtn);
  const shutterRing = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.008, 8, 24), mat.signal);
  shutterRing.rotation.x = Math.PI / 2;
  shutterRing.position.set(0.42, H / 2 + 0.085, -0.18);
  top.add(shutterRing);

  const shoe = new THREE.Group();
  const railL = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.03, 0.2), mat.steel);
  railL.position.set(-0.014, 0, 0);
  const railR = railL.clone(); railR.position.x = 0.014;
  const shoeBase = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.012, 0.2), mat.gold);
  shoe.add(railL, railR, shoeBase);
  shoe.position.set(0.05, H / 2 + 0.06, -0.05);
  top.add(shoe);

  const recLed = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 10), mat.nv);
  recLed.position.set(0.56, H / 2 + 0.05, 0.2);
  top.add(recLed);

  /* --- rear LCD on articulated hinge --- */
  const lcd = part('lcd', new THREE.Vector3(0, 0, -1.5));
  const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.5, 12), mat.steelDark);
  hinge.rotation.z = Math.PI / 2;
  hinge.position.set(W / 2 - 0.16, 0.05, -D / 2 - 0.02);
  lcd.add(hinge);
  const lcdPivot = new THREE.Group();
  lcdPivot.position.set(W / 2 - 0.16, 0.05, -D / 2 - 0.02);
  lcd.add(lcdPivot);
  const lcdBody = rBox(0.72, 0.52, 0.035, 0.02, mat.bodyDark);
  lcdBody.position.set(-0.36, 0, -0.03);
  lcdPivot.add(lcdBody);
  const lcdScreenMat = new THREE.MeshBasicMaterial({ map: screen ? screen.texture : null, color: 0xffffff });
  const lcdScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.42), screen ? lcdScreenMat : mat.screenDark);
  lcdScreen.position.set(-0.36, 0, -0.055);
  lcdScreen.rotation.y = Math.PI;
  lcdPivot.add(lcdScreen);

  /* --- internals --- */
  const shutter = part('shutter', new THREE.Vector3(-0.55, 0.25, 0.1));
  const shutterBox = rBox(0.52, 0.5, 0.16, 0.02, mat.bodyDark);
  shutterBox.position.set(-0.18, 0.06, 0.08);
  shutter.add(shutterBox);
  const curtainA = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.34), new THREE.MeshStandardMaterial({ color: 0x30383a, metalness: 0.7, roughness: 0.3, side: THREE.DoubleSide }));
  curtainA.position.set(-0.18, 0.06, 0.15);
  shutter.add(curtainA);
  const curtainB = curtainA.clone();
  curtainB.position.z = 0.02;
  curtainB.material = new THREE.MeshStandardMaterial({ color: 0x1a2022, metalness: 0.6, roughness: 0.4, side: THREE.DoubleSide });
  shutter.add(curtainB);

  const sensor = part('sensor', new THREE.Vector3(-0.2, -0.7, 0.9));
  const ibis = rBox(0.42, 0.42, 0.07, 0.02, mat.steelDark);
  ibis.position.set(-0.12, 0.02, D / 2 - 0.16);
  sensor.add(ibis);
  const sensorFace = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.22), new THREE.MeshStandardMaterial({ color: 0x0d2a1a, emissive: 0x76b900, emissiveIntensity: 0.12, roughness: 0.15, metalness: 0.6 }));
  sensorFace.position.set(-0.12, 0.02, D / 2 - 0.115);
  sensor.add(sensorFace);
  const sensorFrame = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.014, 8, 4), mat.gold);
  sensorFrame.position.set(-0.12, 0.02, D / 2 - 0.11);
  sensor.add(sensorFrame);

  const pcb = part('pcb', new THREE.Vector3(0.7, -0.55, 0.2));
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.6, 0.03), mat.pcb);
  board.position.set(0.05, 0.05, -0.12);
  pcb.add(board);
  const digic = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.02), mat.steelDark);
  digic.position.set(0.18, 0.16, -0.1);
  pcb.add(digic);
  for (let i = 0; i < 4; i++) {
    const chip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.015), mat.bodyDark);
    chip.position.set(-0.18 + (i % 2) * 0.24, -0.08 - Math.floor(i / 2) * 0.2, -0.1);
    pcb.add(chip);
  }

  const battery = part('battery', new THREE.Vector3(0.55, -0.9, -0.9));
  const cell = rBox(0.3, 0.42, 0.13, 0.02, new THREE.MeshStandardMaterial({ color: 0x323a3c, roughness: 0.5 }));
  cell.position.set(0.34, -0.18, -0.05);
  battery.add(cell);
  const cellCap = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 12), mat.gold);
  cellCap.position.set(0.34, 0.06, -0.05);
  battery.add(cellCap);

  const sd = part('sd', new THREE.Vector3(-0.85, -0.85, -0.7));
  const sdDoor = rBox(0.3, 0.34, 0.05, 0.02, mat.body);
  sdDoor.position.set(-0.45, -0.22, -D / 2 + 0.08);
  sd.add(sdDoor);
  const sdSlot1 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.03, 0.12), mat.bodyDark);
  sdSlot1.position.set(-0.45, -0.12, -D / 2 + 0.1);
  sd.add(sdSlot1);
  const sdSlot2 = sdSlot1.clone();
  sdSlot2.position.y = -0.3;
  sd.add(sdSlot2);

  /* --- base + tripod socket --- */
  const base = part('base', new THREE.Vector3(0, -1.05, 0));
  const plateB = new THREE.Mesh(new THREE.BoxGeometry(W * 0.92, 0.05, D * 0.92), mat.bodyDark);
  plateB.position.y = -H / 2 - 0.02;
  base.add(plateB);
  const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 16), mat.steel);
  socket.position.set(0, -H / 2 - 0.055, 0.02);
  base.add(socket);
  const socketThread = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.03, 12), new THREE.MeshStandardMaterial({ color: 0xa8915f, metalness: 0.9, roughness: 0.4 }));
  socketThread.position.set(0, -H / 2 - 0.08, 0.02);
  base.add(socketThread);

  return { group, parts };
}

/* ---------------- Tripod ---------------- */

export function buildTripod(scale = 1) {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color: 0x242a2c, roughness: 0.5, metalness: 0.7 });
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.12, 16), m);
  head.position.y = 0.95;
  g.add(head);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.013, 1.9, 8), m);
    leg.position.set(Math.cos(a) * 0.42, 0.03, Math.sin(a) * 0.42);
    leg.rotation.z = Math.cos(a) * 0.42;
    leg.rotation.x = -Math.sin(a) * 0.42;
    g.add(leg);
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), m);
    foot.position.set(Math.cos(a) * 0.84, -0.9, Math.sin(a) * 0.84);
    g.add(foot);
  }
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 12), new THREE.MeshStandardMaterial({ color: 0xa8915f, metalness: 0.9, roughness: 0.35 }));
  plate.position.y = 1.03;
  g.add(plate);
  g.scale.setScalar(scale);
  return g;
}

/* ---------------- Limited orbit controls ---------------- */

export function limitedOrbit(camera, dom, opts = {}) {
  const c = new OrbitControls(camera, dom);
  c.enableDamping = true;
  c.dampingFactor = 0.08;
  c.enablePan = false;
  c.minDistance = opts.min ?? 2.2;
  c.maxDistance = opts.max ?? 5.5;
  c.minPolarAngle = opts.minPolar ?? Math.PI * 0.26;
  c.maxPolarAngle = opts.maxPolar ?? Math.PI * 0.62;
  c.minAzimuthAngle = opts.minAz ?? -Math.PI * 0.42;
  c.maxAzimuthAngle = opts.maxAz ?? Math.PI * 0.42;
  c.rotateSpeed = 0.65;
  return c;
}
