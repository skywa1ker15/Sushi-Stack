// 3D scene + stacking gameplay.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { PIECES, buildPiece } from './models.js';
import { buildEnv, FRAME_YAW } from './env.js';
import { patternsFor } from './levels.js';
import { sfx } from './audio.js';

const R = 2.1;            // half width of the slide path
const GRAV = 60;
const HOVER = 1.7;        // how far above the tower the next piece slides
const PERFECT = 0.11;     // centre tolerance for a perfect drop
const EDGE = 0.85;        // fraction of the supporting half-width that still holds
const MAX_LIVES = 3;
const FEVER = 5;          // perfect streak that triggers fever
const FOV = 42;
const TAN = Math.tan((FOV * Math.PI) / 360);
const BOARD = { x: 0, z: 0, ex: 1.65, ez: 1.65 };
const YAW0 = Math.PI / 4;                 // the camera looks at the tower's corner
const ELEV = 0.46;                        // camera height per unit of ground distance
const CH = 1 / Math.sqrt(1 + ELEV * ELEV), CV = ELEV * CH;
const SQ = Math.SQRT1_2;
const LIFT = 0.5;                         // aim a little above the tower top so the sky shows
const CONFETTI = ['#ff7a9a', '#ffd257', '#7be0a8', '#7cc4ff', '#c9a0ff', '#ffffff'];

let renderer, scene, camera, hemi, sun, rim, canvas, tower, frameGroup, marker, env = null, cb = {};
let composer = null, bloom = null, finish = null, envTex = null, skyTex = null, skyStops = null, skyProgress = 0;
// Render quality: 2 = bloom + depth blur + grading, 1 = depth blur + grading, 0 = plain (slow devices).
let tier = 2, adaptive = true, slowT = 0, slowN = 0;
const SKY_SPAN = 0.3125;                  // share of the sky gradient on screen at once

// Finishing pass: miniature-style blur above and below the tower, gentle saturation lift and a vignette.
const FinishShader = {
  uniforms: { tDiffuse: { value: null }, px: { value: new THREE.Vector2() }, blur: { value: 0 }, vig: { value: 0.55 }, sat: { value: 1.08 } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform vec2 px; uniform float blur; uniform float vig; uniform float sat; varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      float a = smoothstep(0.25, 0.55, abs(vUv.y - 0.38)) * blur;
      if (a > 0.01) {
        vec2 r = px * a;
        c += texture2D(tDiffuse, vUv + r * vec2(1.0, 0.0)) + texture2D(tDiffuse, vUv + r * vec2(-1.0, 0.0))
           + texture2D(tDiffuse, vUv + r * vec2(0.0, 1.0)) + texture2D(tDiffuse, vUv + r * vec2(0.0, -1.0))
           + texture2D(tDiffuse, vUv + r * vec2(0.7, 0.7)) + texture2D(tDiffuse, vUv + r * vec2(-0.7, 0.7))
           + texture2D(tDiffuse, vUv + r * vec2(0.7, -0.7)) + texture2D(tDiffuse, vUv + r * vec2(-0.7, -0.7))
           + texture2D(tDiffuse, vUv + r * vec2(0.5, 0.0)) + texture2D(tDiffuse, vUv + r * vec2(-0.5, 0.0))
           + texture2D(tDiffuse, vUv + r * vec2(0.0, 0.5)) + texture2D(tDiffuse, vUv + r * vec2(0.0, -0.5));
        c /= 13.0;
      }
      float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
      c.rgb = mix(vec3(l), c.rgb, sat);
      vec2 q = vUv - 0.5;
      c.rgb *= 1.0 - vig * dot(q, q);
      gl_FragColor = c;
    }`,
};
let W = 1, H = 1, camDist = 17, lastT = 0;
const cam = { x: 0, y: 1.5, z: 0, d: 10, yaw: YAW0, shake: 0 };
const v3 = new THREE.Vector3();
const col = new THREE.Color();

const S = {
  mode: 'idle', paused: false, render: true, cfg: null,
  stack: [], cur: null, falling: [], timers: [],
  topY: 0, lives: MAX_LIVES, livesLost: 0, score: 0, combo: 0, bestCombo: 0,
  perfects: 0, placed: 0, coins: 0, luckies: 0, time: 0, revived: false, lastId: null, trail: 0,
  slowT: 0, shield: false, magnet: 0, boostsUsed: 0, gustT: 0,
};
let boardSkin = null, trailStyle = null;

// ---------- particles ----------
function spriteTexture(draw) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  draw(g);
  return new THREE.CanvasTexture(c);
}

const TEX = {
  dot: () => spriteTexture((g) => {
    const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.65, 'rgba(255,255,255,0.95)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
  }),
  star: () => spriteTexture((g) => {
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 13 : 29;
      g.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r);
    }
    g.closePath();
    g.lineJoin = 'round';
    g.lineWidth = 6;
    g.strokeStyle = '#fff';
    g.stroke();
    g.fill();
  }),
  heart: () => spriteTexture((g) => {
    g.beginPath();
    g.moveTo(32, 56);
    g.bezierCurveTo(2, 34, 8, 8, 32, 22);
    g.bezierCurveTo(56, 8, 62, 34, 32, 56);
    g.fill();
  }),
};

class Particles {
  constructor(tex, size, max) {
    this.max = max;
    this.next = 0;
    this.pos = new Float32Array(max * 3).fill(-9999);
    this.col = new Float32Array(max * 4);
    this.vel = new Float32Array(max * 3);
    this.life = new Float32Array(max);
    this.span = new Float32Array(max);
    this.grav = new Float32Array(max);
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.geo.setAttribute('color', new THREE.BufferAttribute(this.col, 4));
    this.points = new THREE.Points(this.geo, new THREE.PointsMaterial({ size, map: tex, vertexColors: true, transparent: true, depthWrite: false, alphaTest: 0.01, fog: false }));
    this.points.material.color.setScalar(2.4);   // slightly over-bright so sparkles pick up bloom
    this.points.frustumCulled = false;
  }

  emit(n, x, y, z, { colors, speed = 4, up = 2, grav = 9, life = 0.7, spread = 0.3, push = null }) {
    for (let i = 0; i < n; i++) {
      const k = this.next;
      this.next = (this.next + 1) % this.max;
      // across = screen-horizontal, depth = towards the camera
      const a = Math.random() * Math.PI * 2, s = speed * (0.4 + Math.random() * 0.6);
      const pa = Math.cos(a) * spread, pd = Math.sin(a) * spread * 0.5 + 0.6;
      const va = Math.cos(a) * s, vd = Math.sin(a) * s * 0.4;
      this.pos[k * 3] = x + (pa + pd) * SQ;
      this.pos[k * 3 + 1] = y + Math.random() * 0.1;
      this.pos[k * 3 + 2] = z + (pd - pa) * SQ;
      this.vel[k * 3] = (va + vd) * SQ + (push ? push[0] : 0);
      this.vel[k * 3 + 1] = up * (0.5 + Math.random());
      this.vel[k * 3 + 2] = (vd - va) * SQ + (push ? push[1] : 0);
      col.set(colors[(Math.random() * colors.length) | 0]);
      this.col[k * 4] = col.r; this.col[k * 4 + 1] = col.g; this.col[k * 4 + 2] = col.b; this.col[k * 4 + 3] = 1;
      this.life[k] = this.span[k] = life * (0.6 + Math.random() * 0.6);
      this.grav[k] = grav;
    }
  }

  update(dt) {
    const { pos, vel, col: c, life, span, grav } = this;
    for (let k = 0; k < this.max; k++) {
      if (life[k] <= 0) continue;
      life[k] -= dt;
      if (life[k] <= 0) { c[k * 4 + 3] = 0; pos[k * 3 + 1] = -9999; continue; }
      vel[k * 3 + 1] -= grav[k] * dt;
      pos[k * 3] += vel[k * 3] * dt;
      pos[k * 3 + 1] += vel[k * 3 + 1] * dt;
      pos[k * 3 + 2] += vel[k * 3 + 2] * dt;
      c[k * 4 + 3] = Math.min(1, (life[k] / span[k]) * 2);
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
  }
}

let dots, stars, hearts, rings = [], petals, petalPos, petalMat;
const PETALS = 46;

function updateFx(dt) {
  dots.update(dt);
  stars.update(dt);
  hearts.update(dt);

  for (const r of rings) {
    if (r.t < 0) continue;
    r.t += dt;
    const k = r.t / 0.55;
    if (k >= 1) { r.t = -1; r.mesh.visible = false; continue; }
    r.mesh.scale.setScalar(1 + k * 2.6);
    r.mesh.material.opacity = r.o * (1 - k);
  }

  for (let i = 0; i < PETALS; i++) {
    petalPos[i * 3] += Math.sin(S.time * 0.7 + i) * 0.35 * dt;
    petalPos[i * 3 + 1] -= (0.35 + (i % 5) * 0.12) * dt;
    if (petalPos[i * 3 + 1] < cam.y - 12) petalPos[i * 3 + 1] += 24;
    else if (petalPos[i * 3 + 1] > cam.y + 12) petalPos[i * 3 + 1] -= 24;
    const lx = (cam.x - cam.z) * SQ;
    if (petalPos[i * 3] < lx - 10) petalPos[i * 3] += 20;
    else if (petalPos[i * 3] > lx + 10) petalPos[i * 3] -= 20;
  }
  petals.geometry.attributes.position.needsUpdate = true;
}

function ring(x, y, z, color = 0xffe27a, o = 0.85) {
  const r = rings.find((q) => q.t < 0) || rings[0];
  r.t = 0;
  r.o = o;
  r.mesh.visible = true;
  r.mesh.material.color.set(color);
  r.mesh.position.set(x, y + 0.03, z);
  r.mesh.scale.setScalar(1);
}

// ---------- setup ----------
export function init(canvasEl, callbacks) {
  canvas = canvasEl;
  cb = callbacks;
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.15;
  scene = new THREE.Scene();
  // soft studio reflections for the glossy fish, roe and gold
  const pmrem = new THREE.PMREMGenerator(renderer);
  envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  scene.environment = envTex;
  scene.fog = new THREE.Fog(0xffffff, 30, 80);
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 4; skyCanvas.height = 512;
  skyTex = new THREE.CanvasTexture(skyCanvas);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  skyTex.repeat.set(1, SKY_SPAN);
  scene.background = skyTex;
  camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 220);

  hemi = new THREE.HemisphereLight(0xffffff, 0xf2cfa8, 1.75);
  scene.add(hemi);
  sun = new THREE.DirectionalLight(0xfff1dc, 1.9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -6; sc.right = 6; sc.top = 6; sc.bottom = -6; sc.near = 1; sc.far = 70;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 5;
  scene.add(sun, sun.target);
  // coloured back light: a soft rim that lifts the tower off the background
  rim = new THREE.DirectionalLight(0xffffff, 1.5);
  scene.add(rim, rim.target);

  tower = new THREE.Group();
  scene.add(tower);

  dots = new Particles(TEX.dot(), 0.28, 420);
  stars = new Particles(TEX.star(), 0.42, 160);
  hearts = new Particles(TEX.heart(), 0.46, 60);
  scene.add(dots.points, stars.points, hearts.points);

  for (let i = 0; i < 5; i++) {
    const m = new THREE.Mesh(
      new THREE.RingGeometry(0.82, 1, 48),
      new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })
    );
    m.rotation.x = -Math.PI / 2;
    m.visible = false;
    scene.add(m);
    rings.push({ mesh: m, t: -1, o: 0.85 });
  }

  petalPos = new Float32Array(PETALS * 3);
  for (let i = 0; i < PETALS; i++) {
    petalPos[i * 3] = (Math.random() - 0.5) * 20;
    petalPos[i * 3 + 1] = (Math.random() - 0.5) * 24;
    petalPos[i * 3 + 2] = -1 - Math.random() * 4;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(petalPos, 3));
  petalMat = new THREE.PointsMaterial({ size: 0.3, map: TEX.dot(), color: 0xfff3d6, transparent: true, opacity: 0.8, depthWrite: false });
  petals = new THREE.Points(g, petalMat);
  petals.frustumCulled = false;
  frameGroup = new THREE.Group();
  frameGroup.rotation.y = FRAME_YAW;
  frameGroup.add(petals);
  scene.add(frameGroup);

  // soft footprint on the tower top showing where the sliding piece will land
  marker = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.32, depthWrite: false }));
  marker.rotation.x = -Math.PI / 2;
  marker.visible = false;
  scene.add(marker);

  setupPost();
  setWorld(0);
  resize();
  window.addEventListener('resize', resize);
  requestAnimationFrame(frame);
}

function setupPost() {
  const ext = renderer.extensions;
  if (!renderer.capabilities.isWebGL2 || !(ext.has('EXT_color_buffer_float') || ext.has('EXT_color_buffer_half_float'))) { tier = 0; adaptive = false; return; }
  try { const t = +localStorage.getItem('sushi-stack-gfx'); if (t >= 0 && t <= 2 && localStorage.getItem('sushi-stack-gfx') !== null) tier = t; } catch (e) { /* no storage */ }
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.25, 0.55, 1.4);
  composer.addPass(bloom);
  finish = new ShaderPass(FinishShader);
  composer.addPass(finish);
  composer.addPass(new OutputPass());
}

// Quality can be forced (settings, screenshots); otherwise it steps down on its own when frames run slow.
export function setQuality(t, auto = false) {
  tier = composer ? Math.max(0, Math.min(2, t)) : 0;
  adaptive = auto && !!composer;
  slowT = 0; slowN = 0;
  if (renderer) resize();
}
export const quality = () => tier;

function watchFrameRate(raw) {
  if (!adaptive || tier === 0 || raw > 0.25 || S.paused) return;
  slowT += raw; slowN++;
  if (slowN < 90) return;
  const avg = slowT / slowN;
  slowT = 0; slowN = 0;
  if (avg > 0.027) {
    tier--;
    try { localStorage.setItem('sushi-stack-gfx', String(tier)); } catch (e) { /* no storage */ }
    resize();
  }
}

const cA = new THREE.Color(), cB = new THREE.Color();
function skyColor(v) {
  const n = skyStops.length - 1, f = Math.max(0, Math.min(0.9999, v)) * n, i = Math.floor(f);
  return cA.set(skyStops[i]).lerp(cB.set(skyStops[i + 1]), f - i);
}

// The sky is a tall gradient; the view slides up it as the tower grows.
export function setSky(stops) {
  skyStops = stops;
  const g = skyTex.image.getContext('2d');
  const gr = g.createLinearGradient(0, 512, 0, 0);
  stops.forEach((c, i) => gr.addColorStop(i / (stops.length - 1), c));
  g.fillStyle = gr;
  g.fillRect(0, 0, 4, 512);
  skyTex.needsUpdate = true;
}
export function setProgress(p) { skyProgress = Math.max(0, Math.min(1, p)); }

let worldNow = -1, skyNow = 0;
export function setWorld(w, petal) {
  if (petal && petalMat) petalMat.color.set(petal);
  if (petal && rim) rim.color.set(petal).lerp(cB.set(0xffffff), 0.35);
  if (w === worldNow) return;
  worldNow = w;
  if (env) scene.remove(env.group);
  env = buildEnv(w, boardSkin);
  scene.add(env.group);
  hemi.color.set(env.hemi[0]); hemi.groundColor.set(env.hemi[1]); hemi.intensity = env.hemi[2] * 0.34;
  sun.color.set(env.sun[0]); sun.intensity = env.sun[1] * 0.9;
  scene.environmentIntensity = env.night ? 0.27 : 0.3;
  rim.intensity = env.night ? 2.2 : 1.3;
  if (bloom) bloom.strength = env.night ? 0.42 : 0.25;
}

// Cosmetics picked in the collection: the serving board and the trail a dropping roll leaves.
export function setStyle(board, trail) {
  trailStyle = trail || null;
  if (board === boardSkin) return;
  boardSkin = board || null;
  if (worldNow >= 0) { const w = worldNow; worldNow = -1; setWorld(w); }
}

function resize() {
  W = window.innerWidth || 1;
  H = window.innerHeight || 1;
  const dpr = Math.min(window.devicePixelRatio || 1, tier === 2 ? 2 : 1.5);
  renderer.setPixelRatio(dpr);
  renderer.setSize(W, H, false);
  if (composer) {
    composer.setPixelRatio(dpr);
    composer.setSize(W, H);
    bloom.enabled = tier === 2;
    bloom.resolution.set(W * dpr * 0.5, H * dpr * 0.5);
    finish.uniforms.px.value.set(1 / W, 1 / H);
    finish.uniforms.blur.value = Math.min(W, H) * 0.008;
  }
  const sm = tier === 0 ? 1024 : 2048;
  if (sun.shadow.mapSize.x !== sm) { sun.shadow.mapSize.set(sm, sm); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
  camera.aspect = W / H;
  camera.updateProjectionMatrix();
  camDist = Math.min(18, Math.max(8, 2.6 / (TAN * camera.aspect)));
}

function studio() {
  const sc = new THREE.Scene();
  sc.environment = envTex;
  sc.environmentIntensity = 0.6;
  sc.add(new THREE.HemisphereLight(0xffffff, 0xf0d8c4, 1.45));
  const dl = new THREE.DirectionalLight(0xffffff, 2.1);
  dl.position.set(2, 6, 5);
  sc.add(dl);
  const back = new THREE.DirectionalLight(0xffe6d0, 1.2);
  back.position.set(-3, 4, -5);
  sc.add(back);
  return sc;
}

// Renders every piece to a transparent PNG data URL (used by the collection and win screens).
export function makeThumbs(size = 200) {
  const out = {};
  const sc = studio();
  const cm = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  renderer.setPixelRatio(1);
  renderer.setSize(size, size, false);
  for (const def of PIECES) {
    const m = buildPiece(def);
    sc.add(m);
    const d = 3.3 + def.hw * 1.7;
    cm.position.set(d * 0.3, def.h / 2 + d * 0.42, d * 0.86);
    cm.lookAt(0, def.h / 2, 0);
    renderer.render(sc, cm);
    out[def.id] = canvas.toDataURL('image/png');
    sc.remove(m);
  }
  resize();
  return out;
}

// Square, transparent render of a small tower: source art for the app icon and store graphics.
export function renderHero(size, ids) {
  const sc = studio();
  let y = 0;
  const offs = [0, 0.12, -0.08, 0.05, -0.1, 0.06];
  ids.forEach((id, i) => {
    const def = PIECES.find((p) => p.id === id);
    const m = buildPiece(def);
    m.position.set(offs[i % offs.length], y, 0);
    m.rotation.y = i % 2 ? 0.22 : -0.18;
    sc.add(m);
    y += def.h;
  });
  const cm = new THREE.PerspectiveCamera(30, 1, 0.1, 80);
  const d = (y + 1.9) / (2 * Math.tan((15 * Math.PI) / 180));
  cm.position.set(d * 0.2, y / 2 + d * 0.3, d * 0.93);
  cm.lookAt(0, y / 2, 0);
  renderer.setPixelRatio(1);
  renderer.setSize(size, size, false);
  renderer.render(sc, cm);
  const url = canvas.toDataURL('image/png');
  resize();
  return url;
}

// ---------- run control ----------
function clearRun() {
  tower.clear();
  S.stack = []; S.cur = null; S.falling = []; S.timers = [];
  S.topY = 0; S.lives = MAX_LIVES; S.livesLost = 0; S.score = 0; S.combo = 0; S.bestCombo = 0;
  S.perfects = 0; S.placed = 0; S.coins = 0; S.luckies = 0; S.revived = false; S.lastId = null; S.paused = false;
  S.slowT = 0; S.shield = false; S.magnet = 0; S.boostsUsed = 0; S.gustT = 0;
}

// Half extents of a piece along world X and Z once it is turned for its slide axis.
function extents(def, axis) {
  if (def.round) return [def.hw, def.hw];
  return axis === 'z' ? [def.hd, def.hw] : [def.hw, def.hd];
}

function orient(mesh, def, axis) {
  mesh.rotation.y = def.round ? YAW0 : axis === 'z' ? Math.PI / 2 : 0;
}

function item(mesh, def, x, y, z, axis) {
  const [ex, ez] = extents(def, axis);
  return { mesh, x, y, z, ex, ez, axis, h: def.h, def, sqT: 9, sqA: 0, wobT: 9, wobA: 0, happy: 0, blink: 1 + Math.random() * 4 };
}

export function startIdle(pool) {
  clearRun();
  S.mode = 'idle';
  S.cfg = null;
  const n = Math.min(5, Math.max(4, pool.length + 2));
  for (let i = 0; i < n; i++) {
    const def = pool[(i * 3 + 1) % pool.length];
    const axis = i % 2 ? 'z' : 'x';
    const mesh = buildPiece(def);
    const x = i === 0 ? 0 : (Math.random() - 0.5) * 0.24, z = i === 0 ? 0 : (Math.random() - 0.5) * 0.24;
    mesh.position.set(x, S.topY, z);
    orient(mesh, def, axis);
    tower.add(mesh);
    S.stack.push(item(mesh, def, x, S.topY, z, axis));
    S.topY += def.h;
  }
}

export function startRun(cfg) {
  clearRun();
  S.cfg = cfg;
  S.mode = 'play';
  cam.x = 0;
  cam.z = 0;
  spawn();
  cb.hud(S);
}

export function setPaused(p) { S.paused = p; }
export function setRender(r) { S.render = r; }
export function state() { return S; }
export function result() {
  return {
    score: S.score, perfects: S.perfects, placed: S.placed, livesLost: S.livesLost,
    coins: S.coins, bestCombo: S.bestCombo, luckies: S.luckies, target: S.cfg ? S.cfg.target : 0, revived: S.revived, boostsUsed: S.boostsUsed,
  };
}

export function revive() {
  if (S.mode !== 'over') return;
  S.revived = true;
  S.lives = 2;
  S.mode = 'play';
  S.timers = [];
  hearts.emit(14, cam.x, S.topY + 1, cam.z, { colors: ['#ff7a9a', '#ffb3c4'], speed: 3, up: 4, grav: 3, life: 1.2 });
  spawn();
  cb.hud(S);
}

// Boosters: 'slow' halves the slide speed for a while, 'shield' forgives the next miss, 'magnet' snaps the next landings.
export function useBoost(kind) {
  if (S.mode !== 'play' || S.paused) return false;
  if (kind === 'slow') { if (S.slowT > 0) return false; S.slowT = 10; sfx('slow'); }
  else if (kind === 'shield') { if (S.shield) return false; S.shield = true; sfx('boost'); }
  else if (kind === 'magnet') { if (S.magnet > 0) return false; S.magnet = 3; sfx('boost'); }
  else return false;
  S.boostsUsed++;
  const col = kind === 'slow' ? 0x7cc4ff : kind === 'shield' ? 0x7be0a8 : 0xff9ac0;
  ring(cam.x, S.topY, cam.z, col);
  stars.emit(18, cam.x, S.topY + 0.4, cam.z, { colors: [`#${col.toString(16)}`, '#ffffff'], speed: 5, up: 5, grav: 6, life: 1 });
  cb.haptic(30);
  cb.hud(S);
  return true;
}

function top() {
  return S.stack.length ? S.stack[S.stack.length - 1] : BOARD;
}

function after(t, fn) { S.timers.push({ t, fn }); }

function spawn() {
  const cfg = S.cfg;
  let def, tries = 0;
  do { def = cfg.pool[(Math.random() * cfg.pool.length) | 0]; } while (def.id === S.lastId && cfg.pool.length > 1 && ++tries < 5);
  S.lastId = def.id;
  const endless = cfg.mode === 'endless';
  const pats = endless ? patternsFor(Math.floor(S.placed / 2)) : cfg.patterns;
  const base = endless ? Math.min(6.4, cfg.speed + S.placed * 0.045) : cfg.speed;
  // pieces come in from alternating sides of the corner, like a criss-cross tower
  const axis = S.placed % 2 === 0 ? 'x' : 'z';
  const [ex, ez] = extents(def, axis);
  const mesh = buildPiece(def);
  orient(mesh, def, axis);
  mesh.scale.setScalar(0.01);
  tower.add(mesh);
  const cur = {
    def, mesh, axis, ex, ez, pattern: pats[(Math.random() * pats.length) | 0], speed: base * (0.92 + Math.random() * 0.16),
    u: Math.random() < 0.5 ? 0 : 0.5, dir: 1, flip: 0.6 + Math.random(), off: 0, x: 0, z: 0, y: S.topY + HOVER,
    pop: 0, dropping: false, vy: 0, lucky: S.placed >= 2 && Math.random() < (cfg.twist === 'gold' ? 0.4 : 0.09), fx: null,
    wind: cfg.twist === 'wind' ? (Math.random() < 0.5 ? -1 : 1) * (0.9 + Math.random() * 1.3) : 0,
  };
  if (cur.lucky) {
    cur.fx = new THREE.Group();
    const geo = new THREE.OctahedronGeometry(0.12);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffd84a });
    for (let i = 0; i < 5; i++) {
      const s = new THREE.Mesh(geo, mat);
      const a = (i / 5) * Math.PI * 2;
      s.position.set(Math.cos(a) * (def.hw + 0.32), def.h / 2 + Math.sin(a * 2) * 0.12, Math.sin(a) * (def.hw + 0.32));
      cur.fx.add(s);
    }
    mesh.add(cur.fx);
  }
  S.cur = cur;
  sfx('pop');
  if (cur.wind) sfx('gust');
  moveCur(0);
}

function place(c, off) {
  const b = top();
  c.off = off;
  if (c.axis === 'x') { c.x = b.x + off; c.z = b.z; } else { c.x = b.x; c.z = b.z + off; }
}

function moveCur(dt) {
  const c = S.cur;
  let du = (c.speed / (4 * R)) * (S.slowT > 0 ? 0.5 : 1);
  if (c.pattern === 'burst') du *= 0.5 + 0.5 * (1 + Math.sin(S.time * 3.2));
  if (c.pattern === 'feint') {
    c.flip -= dt;
    if (c.flip <= 0) { c.dir *= -1; c.flip = 0.5 + Math.random() * 0.9; }
  }
  c.u = (((c.u + c.dir * du * dt) % 1) + 1) % 1;
  let v = c.pattern === 'sine' ? -Math.cos(c.u * Math.PI * 2) : 1 - 4 * Math.abs(c.u - 0.5);
  if (c.pattern === 'dash') v = Math.sign(v) * (1 - Math.pow(1 - Math.abs(v), 3));
  place(c, R * v);
  c.y = S.topY + HOVER + Math.sin(S.time * 4) * 0.06;
}

export function tap() {
  const c = S.cur;
  if (S.mode !== 'play' || S.paused || !c || c.dropping) return false;
  c.dropping = true;
  c.vy = -7;
  sfx('drop');
  return true;
}

// Test/automation aid: park the sliding piece at an offset (along its slide axis) from the tower top.
export function debugAlign(off) {
  if (S.cur && !S.cur.dropping) { place(S.cur, off); S.cur.wind = 0; S.cur.dropping = true; S.cur.vy = -7; return true; }
  return false;
}

function screenPos(x, y, z) {
  v3.set(x, y, z).project(camera);
  return [(v3.x * 0.5 + 0.5) * W, (-v3.y * 0.5 + 0.5) * H];
}

function setEyes(mesh, k) {
  for (const e of mesh.userData.eyes) e.scale.y = k;
  const show = k > 0.6;
  for (const s of mesh.userData.shines) s.visible = show;
}

function land() {
  const c = S.cur, below = top();
  S.cur = null;
  if (c.fx) c.mesh.remove(c.fx);
  c.mesh.scale.setScalar(1);
  c.mesh.rotation.z = 0;
  const onX = c.axis === 'x';
  const be = onX ? below.ex : below.ez, ce = onX ? c.ex : c.ez;
  // roughly: at least half of the piece must be supported (the serving board is more forgiving)
  const tol = S.stack.length ? (EDGE * (be + ce)) / 2 : be - ce * 0.3;
  const adx = Math.abs(c.off), dir = Math.sign(c.off) || 1;

  if (adx > tol) {
    // Missed the support: the piece tips over the edge (or plunges straight past).
    const touching = adx < be + ce;
    c.mesh.position.set(c.x, S.topY, c.z);
    if (onX) c.mesh.rotation.order = 'ZYX';   // tip about the world axis it slid across
    S.falling.push({ mesh: c.mesh, onX, v: touching ? dir * 2.6 : 0, vy: touching ? 2.5 : -9, vr: touching ? dir * (4 + Math.random() * 2) : dir * 1.5 });
    S.combo = 0;
    const saved = S.shield;
    if (saved) S.shield = false; else { S.lives--; S.livesLost++; }
    cam.shake = saved ? 0.25 : 0.6;
    sfx(saved ? 'shield' : 'miss');
    cb.haptic(saved ? 40 : [70, 40, 70]);
    if (saved) { ring(c.x, S.topY, c.z, 0x7be0a8); stars.emit(14, c.x, S.topY + 0.3, c.z, { colors: ['#7be0a8', '#ffffff'], speed: 5, up: 4, grav: 6, life: 0.9 }); }
    else cb.flash('miss');
    dots.emit(14, c.x, S.topY, c.z, { colors: ['#ffffff', '#ffe9d6'], speed: 3.5, up: 3 });
    for (const p of S.stack.slice(-4)) { p.wobT = 0; p.wobA = 0.5; }
    const [sx, sy] = screenPos(c.x, S.topY + 0.6, c.z);
    cb.float(saved ? 'SHIELDED!' : 'MISS', sx, sy, saved ? 'life' : 'bad');
    cb.hud(S);
    if (S.lives <= 0) {
      S.mode = 'over';
      after(0.9, () => { sfx('lose'); cb.lose(result()); });
    } else {
      if (S.lives === 1) after(0.3, () => sfx('warn'));
      after(0.45, () => { if (S.mode === 'play') spawn(); });
    }
    return;
  }

  const pulled = S.magnet > 0 && adx > PERFECT;
  if (S.magnet > 0) S.magnet--;
  const perfect = adx <= PERFECT || pulled;
  if (perfect) place(c, 0);
  if (pulled) sfx('magnet');
  const y = S.topY;
  c.mesh.position.set(c.x, y, c.z);
  const it = item(c.mesh, c.def, c.x, y, c.z, c.axis);
  it.sqT = 0; it.sqA = 1;
  S.stack.push(it);
  // the impact ripples down the tower
  for (let i = S.stack.length - 2, k = 1; i >= 0 && k <= 6; i--, k++) { S.stack[i].sqT = -k * 0.035; S.stack[i].sqA = 0.42 * Math.pow(0.72, k); }
  S.topY += c.def.h;
  S.placed++;
  const [sx, sy] = screenPos(c.x, S.topY + 0.5, c.z);
  let gained = 0;

  if (perfect) {
    S.combo++;
    S.perfects++;
    S.bestCombo = Math.max(S.bestCombo, S.combo);
    S.score += 20 + 10 * Math.min(S.combo, 8);
    gained += S.combo >= FEVER ? 2 : 1;   // fever doubles perfect coins
    it.happy = 0.9;
    ring(c.x, S.topY, c.z, S.combo >= FEVER ? 0xff9ac0 : 0xffe27a);
    stars.emit(10 + Math.min(S.combo, 8) * 2, c.x, S.topY, c.z, { colors: ['#ffe27a', '#ffffff', '#ffc24a'], speed: 5, up: 4, grav: 8, life: 0.9, spread: c.def.hw * 0.7 });
    dots.emit(14, c.x, S.topY, c.z, { colors: ['#fff6d0', '#ffffff'], speed: 4, up: 2.5, grav: 5, life: 0.6, spread: c.def.hw * 0.8 });
    cam.shake = 0.14 + Math.min(S.combo, 6) * 0.02;
    sfx('perfect', S.combo);
    cb.haptic(25);
    cb.flash('perfect');
    cb.float(S.combo > 1 ? `PERFECT ×${S.combo}` : 'PERFECT', sx, sy, 'perfect');
    if (S.combo === FEVER) {
      after(0.12, () => sfx('fever'));
      hearts.emit(16, c.x, S.topY, c.z, { colors: ['#ff7a9a', '#ffb3c4', '#ffffff'], speed: 4, up: 5, grav: 4, life: 1.3 });
      cb.flash('fever');
      cb.float('FEVER! ×2 COINS', sx, sy - 80, 'fever');
      for (const p of S.stack.slice(-8)) p.happy = 1.2;
    }
    if (S.combo === 10 || S.combo === 20) {
      after(0.1, () => sfx('super'));
      dots.emit(50, c.x, S.topY + 0.5, c.z, { colors: CONFETTI, speed: 8, up: 7, grav: 9, life: 1.5, spread: 0.6 });
      cb.float(S.combo === 10 ? 'UNSTOPPABLE!' : 'LEGENDARY!', W / 2, H * 0.3, 'big');
    }
    if (S.combo % 5 === 0 && S.lives < MAX_LIVES) {
      S.lives++;
      sfx('life');
      hearts.emit(8, c.x, S.topY, c.z, { colors: ['#ff5f7e'], speed: 2, up: 5, grav: 3, life: 1.2 });
      cb.float('+1 LIFE', sx, sy - 44, 'life');
    }
  } else {
    S.combo = 0;
    S.score += 10;
    const close = adx > tol * 0.7;
    dots.emit(12, c.x, y, c.z, { colors: ['#ffffff', '#fff1e0'], speed: 3, up: 1.6, grav: 4, life: 0.55, spread: c.def.hw * 0.8 });
    ring(c.x, y, c.z, 0xffffff, 0.35);
    cam.shake = 0.07;
    sfx(close ? 'close' : 'land');
    cb.haptic(12);
    if (close) { it.wobT = 0; it.wobA = 1; }
    cb.float(close ? 'CLOSE!' : '+10', sx, sy, close ? 'warn' : 'plain');
  }
  if (c.lucky) {
    gained += 5;
    S.luckies++;
    sfx('coin');
    stars.emit(16, c.x, S.topY, c.z, { colors: ['#ffd84a', '#fff1a8'], speed: 4, up: 6, grav: 12, life: 1 });
    cb.float('LUCKY +5', sx, sy - 70, 'coin');
  }
  if (c.def.bonus) gained += c.def.bonus;
  if (S.cfg.twist === 'turbo') gained *= 2;
  S.coins += gained;
  cb.hud(S);

  if (S.cfg.target && S.placed >= S.cfg.target) {
    S.mode = 'win';
    sfx('win');
    cb.haptic([30, 50, 30, 50, 80]);
    for (const p of S.stack) p.happy = 6;
    for (let i = 0; i < 7; i++) {
      after(i * 0.25, () => {
        const a = (Math.random() - 0.5) * 4, fy = S.topY * (0.4 + Math.random() * 0.6) + 1;
        const fx = cam.x + a * SQ, fz = cam.z - a * SQ;
        dots.emit(40, fx, fy, fz, { colors: CONFETTI, speed: 7, up: 7, grav: 9, life: 1.6, spread: 0.5 });
        stars.emit(10, fx, fy, fz, { colors: CONFETTI, speed: 6, up: 6, grav: 7, life: 1.4 });
        if (i % 2 === 0) sfx('firework');
      });
    }
    after(1.9, () => cb.win(result()));
  } else {
    if (S.cfg.target && S.placed === Math.ceil(S.cfg.target / 2)) {
      sfx('milestone');
      stars.emit(20, c.x, S.topY + 1, c.z, { colors: CONFETTI, speed: 6, up: 6, grav: 8, life: 1.2 });
      cb.float('HALFWAY!', W / 2, H * 0.3, 'big');
    }
    if (S.cfg.mode === 'endless' && S.placed % 10 === 0) {
      sfx('milestone');
      dots.emit(40, c.x, S.topY + 1, c.z, { colors: CONFETTI, speed: 6, up: 6, grav: 9, life: 1.3 });
      cb.float(`${S.placed} HIGH!`, W / 2, H * 0.3, 'big');
    }
    after(0.12, () => { if (S.mode === 'play' && !S.cur) spawn(); });
  }
}

// ---------- frame ----------
function update(dt) {
  S.time += dt;
  for (let i = S.timers.length - 1; i >= 0; i--) {
    const t = S.timers[i];
    t.t -= dt;
    if (t.t <= 0) { S.timers.splice(i, 1); t.fn(); }
  }

  if (S.slowT > 0) { S.slowT -= dt; if (S.slowT <= 0) { S.slowT = 0; cb.hud(S); } }

  const c = S.cur;
  if (c) {
    if (c.pop < 1) {
      c.pop = Math.min(1, c.pop + dt / 0.2);
      const k = c.pop - 1;
      c.mesh.scale.setScalar(Math.max(0.01, 1 + 2.2 * k * k * k + 1.2 * k * k));
    }
    if (c.fx) c.fx.rotation.y += dt * 4;
    S.trail -= dt;
    if (c.dropping) {
      c.vy -= GRAV * dt;
      c.y += c.vy * dt;
      c.mesh.scale.set(0.9, 1.14, 0.9); // stretch while falling
      if (c.wind) place(c, c.off + c.wind * dt);
      const tr = trailStyle;
      (tr && tr.kind === 'stars' ? stars : tr && tr.kind === 'hearts' ? hearts : dots).emit(tr && tr.kind !== 'dots' ? 1 : 2, c.x, c.y + c.def.h, c.z, { colors: tr ? tr.colors : ['#ffffff'], speed: 0.5, up: 0.3, grav: tr && tr.id === 'bubbles' ? -3 : 0, life: tr && tr.id !== 'sparkle' ? 0.5 : 0.25, spread: c.def.hw * 0.5 });
      if (c.y <= S.topY) { c.y = S.topY; land(); }
    } else if (S.mode === 'play') {
      moveCur(dt);
      c.mesh.rotation.z = Math.sin(S.time * 5) * 0.04;
      if (c.wind) {
        // streaks show which way the gust will push this roll once it drops
        S.gustT -= dt;
        if (S.gustT <= 0) {
          S.gustT = 0.05;
          const px = c.axis === 'x' ? c.wind * 5 : 0, pz = c.axis === 'z' ? c.wind * 5 : 0;
          dots.emit(1, c.x - px * 0.25, c.y + c.def.h * 0.5, c.z - pz * 0.25, { colors: ['#ffffff', '#dff4ff'], speed: 0.3, up: 0.1, grav: 0, life: 0.45, spread: 0.9, push: [px, pz] });
        }
      }
      if (S.trail <= 0 && (S.combo >= 3 || c.lucky)) {
        S.trail = 0.06;
        stars.emit(1, c.x, c.y + c.def.h / 2, c.z, { colors: S.combo >= FEVER ? ['#ff9ac0', '#ffe27a'] : ['#ffe27a'], speed: 0.6, up: 0.4, grav: 2, life: 0.5, spread: c.def.hw });
      }
    }
    if (S.cur === c) c.mesh.position.set(c.x, c.y, c.z);
  }
  const live = S.cur;
  const b = top();
  marker.visible = !!live && !live.dropping && S.mode === 'play' && S.cfg.twist !== 'blind' && Math.abs(live.off) < (live.axis === 'x' ? b.ex : b.ez);
  if (marker.visible) {
    marker.position.set(live.x, S.topY + 0.02, live.z);
    marker.scale.set(live.ex, live.ez, 1);
  }

  for (let i = S.falling.length - 1; i >= 0; i--) {
    const f = S.falling[i];
    f.vy -= GRAV * 0.45 * dt;
    f.mesh.position.y += f.vy * dt;
    if (f.onX) { f.mesh.position.x += f.v * dt; f.mesh.rotation.z -= f.vr * dt; }
    else { f.mesh.position.z += f.v * dt; f.mesh.rotation.x += f.vr * dt; }
    if (f.mesh.position.y < cam.y - 16) { tower.remove(f.mesh); S.falling.splice(i, 1); }
  }

  const win = S.mode === 'win', showAll = win || S.mode === 'idle';
  const n = S.stack.length;
  for (let i = n - 1; i >= 0; i--) {
    const p = S.stack[i];
    p.mesh.visible = showAll || p.y > S.topY - 15;
    if (!p.mesh.visible) continue;
    if (p.sqT < 0.7) {
      p.sqT += dt;
      const k = p.sqT < 0 || p.sqT >= 0.7 ? 0 : Math.exp(-7 * p.sqT) * Math.cos(20 * p.sqT) * p.sqA;
      p.mesh.scale.set(1 + 0.18 * k, 1 - 0.3 * k, 1 + 0.18 * k);
    }
    if (p.wobT < 0.9) {
      p.wobT += dt;
      p.mesh.rotation.z = p.wobT >= 0.9 ? 0 : Math.sin(p.wobT * 22) * 0.09 * p.wobA * Math.exp(-4.5 * p.wobT);
    }
    // faces: blink now and then, squint happily after a perfect
    if (p.happy > 0) { p.happy -= dt; setEyes(p.mesh, p.happy > 0 ? 0.3 : 1); }
    else {
      p.blink -= dt;
      if (p.blink < 0) { p.blink = 2 + Math.random() * 4; setEyes(p.mesh, 1); }
      else if (p.blink < 0.12) setEyes(p.mesh, 0.15);
    }
    p.mesh.position.y = win ? p.y + Math.max(0, Math.sin(S.time * 7 - i * 0.55)) * 0.16 : p.y;
  }
  updateFx(dt);
}

function updateCamera(dt) {
  let tx, ty, tz, td, yaw = YAW0;
  if (S.mode === 'idle') {
    yaw = YAW0 + Math.sin(S.time * 0.35) * 0.35;
    tx = 0; tz = 0; ty = -0.5; td = camDist * 1.42;   // tower stands between the logo and the buttons
  } else if (S.mode === 'win') {
    yaw = YAW0 + Math.sin(S.time * 0.6) * 0.4;
    const t = top();
    tx = S.stack.length ? (S.stack[0].x + t.x) / 2 : 0;
    tz = S.stack.length ? (S.stack[0].z + t.z) / 2 : 0;
    ty = S.topY * 0.5 - LIFT;
    td = Math.max(camDist * 0.75, ((S.topY + 4) / (2 * TAN)) * 1.12);
  } else {
    const t = top();
    tx = t.x; tz = t.z; ty = S.topY + 1.15; td = camDist;
  }
  const k = 1 - Math.exp(-dt * 5);
  cam.x += (tx - cam.x) * k;
  cam.y += (ty - cam.y) * k;
  cam.z += (tz - cam.z) * k;
  cam.yaw += (yaw - cam.yaw) * k;
  cam.d += (td - cam.d) * (1 - Math.exp(-dt * 2.5));
  cam.shake *= Math.exp(-dt * 9);
  const sx = (Math.random() - 0.5) * cam.shake, sy = (Math.random() - 0.5) * cam.shake;
  camera.position.set(cam.x + Math.sin(cam.yaw) * cam.d * CH + sx, cam.y + cam.d * CV + sy, cam.z + Math.cos(cam.yaw) * cam.d * CH);
  camera.lookAt(cam.x + sx, cam.y + LIFT + sy, cam.z);
  // key light from the camera's upper left, so the two visible sides shade differently
  sun.position.set(cam.x - 0.7, Math.max(cam.y + 12, S.topY + 6), cam.z + 6.3);
  sun.target.position.set(cam.x, cam.y - 1, cam.z);
  sun.target.updateMatrixWorld();
  rim.position.set(cam.x - 5, cam.y + 5, cam.z - 7);
  rim.target.position.set(cam.x, cam.y - 0.5, cam.z);
  rim.target.updateMatrixWorld();
  if (skyStops) {
    skyNow += (skyProgress - skyNow) * (1 - Math.exp(-dt * 1.6));
    const o = skyNow * (1 - SKY_SPAN);
    skyTex.offset.y = o;
    scene.fog.color.copy(skyColor(o + SKY_SPAN * 0.5));
  }
  env.update(S.time, (cam.x - cam.z) * SQ, cam.y);
}

function frame(now) {
  requestAnimationFrame(frame);
  const raw = Math.max(0, (now - lastT) / 1000);
  const dt = Math.min(0.033, raw);
  lastT = now;
  if (!S.render) return;
  watchFrameRate(raw);
  if (!S.paused) update(dt);
  updateCamera(S.paused ? 0 : dt);
  if (composer && tier > 0) composer.render(dt);
  else renderer.render(scene, camera);
}
