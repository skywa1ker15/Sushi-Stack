// 3D scene + stacking gameplay.
import * as THREE from 'three';
import { PIECES, buildPiece, buildBoard } from './models.js';
import { patternsFor } from './levels.js';
import { sfx } from './audio.js';

const R = 2.1;            // half width of the slide path
const GRAV = 60;
const HOVER = 1.7;        // how far above the tower the next piece slides
const PERFECT = 0.11;     // centre tolerance for a perfect drop
const EDGE = 0.85;        // fraction of the supporting half-width that still holds
const MAX_LIVES = 3;
const FOV = 42;
const TAN = Math.tan((FOV * Math.PI) / 360);
const BOARD = { x: 0, hw: 1.9 };

let renderer, scene, camera, sun, canvas, tower, cb = {};
let W = 1, H = 1, camDist = 17, lastT = 0;
const cam = { x: 0, y: 1.5, d: 10, yaw: 0, shake: 0 };
const v3 = new THREE.Vector3();
const col = new THREE.Color();

const S = {
  mode: 'idle', paused: false, render: true, cfg: null,
  stack: [], cur: null, falling: [], timers: [],
  topY: 0, lives: MAX_LIVES, livesLost: 0, score: 0, combo: 0, bestCombo: 0,
  perfects: 0, placed: 0, coins: 0, time: 0, revived: false, lastId: null,
};

// ---------- particles ----------
const PMAX = 420;
const pPos = new Float32Array(PMAX * 3), pCol = new Float32Array(PMAX * 4), pVel = new Float32Array(PMAX * 3);
const pLife = new Float32Array(PMAX), pSpan = new Float32Array(PMAX), pGrav = new Float32Array(PMAX);
let pNext = 0, pGeo, rings = [], petals, petalPos, petalMat;
const PETALS = 46;

function dotTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.6, 'rgba(255,255,255,0.9)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

function emit(n, x, y, z, { colors, speed = 4, up = 2, grav = 9, life = 0.7, spread = 0.3 }) {
  for (let i = 0; i < n; i++) {
    const k = pNext;
    pNext = (pNext + 1) % PMAX;
    const a = Math.random() * Math.PI * 2, s = speed * (0.4 + Math.random() * 0.6);
    pPos[k * 3] = x + Math.cos(a) * spread;
    pPos[k * 3 + 1] = y + Math.random() * 0.1;
    pPos[k * 3 + 2] = z + Math.sin(a) * spread;
    pVel[k * 3] = Math.cos(a) * s;
    pVel[k * 3 + 1] = up * (0.5 + Math.random());
    pVel[k * 3 + 2] = Math.sin(a) * s * 0.6;
    col.set(colors[(Math.random() * colors.length) | 0]);
    pCol[k * 4] = col.r; pCol[k * 4 + 1] = col.g; pCol[k * 4 + 2] = col.b; pCol[k * 4 + 3] = 1;
    pLife[k] = pSpan[k] = life * (0.6 + Math.random() * 0.6);
    pGrav[k] = grav;
  }
}

function updateParticles(dt) {
  for (let k = 0; k < PMAX; k++) {
    if (pLife[k] <= 0) continue;
    pLife[k] -= dt;
    if (pLife[k] <= 0) { pCol[k * 4 + 3] = 0; pPos[k * 3 + 1] = -9999; continue; }
    pVel[k * 3 + 1] -= pGrav[k] * dt;
    pPos[k * 3] += pVel[k * 3] * dt;
    pPos[k * 3 + 1] += pVel[k * 3 + 1] * dt;
    pPos[k * 3 + 2] += pVel[k * 3 + 2] * dt;
    pCol[k * 4 + 3] = Math.min(1, (pLife[k] / pSpan[k]) * 2);
  }
  pGeo.attributes.position.needsUpdate = true;
  pGeo.attributes.color.needsUpdate = true;

  for (const r of rings) {
    if (r.t < 0) continue;
    r.t += dt;
    const k = r.t / 0.55;
    if (k >= 1) { r.t = -1; r.mesh.visible = false; continue; }
    r.mesh.scale.setScalar(1 + k * 2.4);
    r.mesh.material.opacity = 0.85 * (1 - k);
  }

  for (let i = 0; i < PETALS; i++) {
    petalPos[i * 3] += Math.sin(S.time * 0.7 + i) * 0.35 * dt;
    petalPos[i * 3 + 1] -= (0.35 + (i % 5) * 0.12) * dt;
    if (petalPos[i * 3 + 1] < cam.y - 12) petalPos[i * 3 + 1] += 24;
    else if (petalPos[i * 3 + 1] > cam.y + 12) petalPos[i * 3 + 1] -= 24;
    if (petalPos[i * 3] < cam.x - 10) petalPos[i * 3] += 20;
    else if (petalPos[i * 3] > cam.x + 10) petalPos[i * 3] -= 20;
  }
  petals.geometry.attributes.position.needsUpdate = true;
}

function ring(x, y) {
  const r = rings.find((q) => q.t < 0) || rings[0];
  r.t = 0;
  r.mesh.visible = true;
  r.mesh.position.set(x, y + 0.03, 0);
  r.mesh.scale.setScalar(1);
}

// ---------- setup ----------
export function init(canvasEl, callbacks) {
  canvas = canvasEl;
  cb = callbacks;
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 200);

  scene.add(new THREE.HemisphereLight(0xffffff, 0xe7c9a8, 1.5));
  sun = new THREE.DirectionalLight(0xfff4e2, 2.3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  const sc = sun.shadow.camera;
  sc.left = -8; sc.right = 8; sc.top = 8; sc.bottom = -8; sc.near = 1; sc.far = 70;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);

  scene.add(buildBoard());
  tower = new THREE.Group();
  scene.add(tower);

  const tex = dotTexture();
  pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 4));
  pPos.fill(-9999);
  const pts = new THREE.Points(pGeo, new THREE.PointsMaterial({ size: 0.26, map: tex, vertexColors: true, transparent: true, depthWrite: false }));
  pts.frustumCulled = false;
  scene.add(pts);

  for (let i = 0; i < 3; i++) {
    const m = new THREE.Mesh(
      new THREE.RingGeometry(0.82, 1, 48),
      new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })
    );
    m.rotation.x = -Math.PI / 2;
    m.visible = false;
    scene.add(m);
    rings.push({ mesh: m, t: -1 });
  }

  petalPos = new Float32Array(PETALS * 3);
  for (let i = 0; i < PETALS; i++) {
    petalPos[i * 3] = (Math.random() - 0.5) * 20;
    petalPos[i * 3 + 1] = (Math.random() - 0.5) * 24;
    petalPos[i * 3 + 2] = -2 - Math.random() * 6;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(petalPos, 3));
  petalMat = new THREE.PointsMaterial({ size: 0.3, map: tex, color: 0xfff3d6, transparent: true, opacity: 0.75, depthWrite: false });
  petals = new THREE.Points(g, petalMat);
  petals.frustumCulled = false;
  scene.add(petals);

  resize();
  window.addEventListener('resize', resize);
  requestAnimationFrame(frame);
}

function resize() {
  W = window.innerWidth || 1;
  H = window.innerHeight || 1;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(W, H, false);
  camera.aspect = W / H;
  camera.updateProjectionMatrix();
  camDist = Math.min(20, Math.max(8.5, 3.05 / (TAN * camera.aspect)));
}

// Renders every piece to a transparent PNG data URL (used by the collection and win screens).
export function makeThumbs(size = 200) {
  const out = {};
  const sc = new THREE.Scene();
  sc.add(new THREE.HemisphereLight(0xffffff, 0xd8c8b8, 1.7));
  const dl = new THREE.DirectionalLight(0xffffff, 2.2);
  dl.position.set(2, 5, 4);
  sc.add(dl);
  const cm = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  renderer.setPixelRatio(1);
  renderer.setSize(size, size, false);
  for (const def of PIECES) {
    const m = buildPiece(def);
    sc.add(m);
    const d = 3.3 + def.hw * 1.7;
    cm.position.set(d * 0.45, def.h / 2 + d * 0.55, d * 0.72);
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
  const sc = new THREE.Scene();
  sc.add(new THREE.HemisphereLight(0xffffff, 0xe0c8b0, 1.7));
  const dl = new THREE.DirectionalLight(0xffffff, 2.4);
  dl.position.set(2, 6, 5);
  sc.add(dl);
  let y = 0;
  const offs = [0, 0.12, -0.08, 0.05, -0.1, 0.06];
  ids.forEach((id, i) => {
    const def = PIECES.find((p) => p.id === id);
    const m = buildPiece(def);
    m.position.set(offs[i % offs.length], y, 0);
    m.rotation.y = i * 0.5;
    sc.add(m);
    y += def.h;
  });
  const cm = new THREE.PerspectiveCamera(30, 1, 0.1, 80);
  const d = (y + 1.9) / (2 * Math.tan((15 * Math.PI) / 180));
  cm.position.set(d * 0.3, y / 2 + d * 0.38, d * 0.9);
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
  S.perfects = 0; S.placed = 0; S.coins = 0; S.revived = false; S.lastId = null; S.paused = false;
}

export function startIdle(pool) {
  clearRun();
  S.mode = 'idle';
  S.cfg = null;
  const n = Math.min(7, Math.max(5, pool.length + 3));
  for (let i = 0; i < n; i++) {
    const def = pool[i % pool.length];
    const mesh = buildPiece(def);
    const x = i === 0 ? 0 : (Math.random() - 0.5) * 0.3;
    mesh.position.set(x, S.topY, 0);
    mesh.rotation.y = Math.random() * Math.PI;
    tower.add(mesh);
    S.stack.push({ mesh, x, y: S.topY, hw: def.hw, h: def.h, def, sqT: 9, sqA: 0 });
    S.topY += def.h;
  }
}

export function startRun(cfg) {
  clearRun();
  S.cfg = cfg;
  S.mode = 'play';
  cam.yaw = 0;
  cam.x = 0;
  spawn();
  cb.hud(S);
}

export function setPaused(p) { S.paused = p; }
export function setRender(r) { S.render = r; }
export function setPetalColor(c) { if (petalMat) petalMat.color.set(c); }
export function state() { return S; }
export function result() {
  return {
    score: S.score, perfects: S.perfects, placed: S.placed, livesLost: S.livesLost,
    coins: S.coins, bestCombo: S.bestCombo, target: S.cfg ? S.cfg.target : 0, revived: S.revived,
  };
}

export function revive() {
  if (S.mode !== 'over') return;
  S.revived = true;
  S.lives = 2;
  S.mode = 'play';
  S.timers = [];
  spawn();
  cb.hud(S);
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
  const mesh = buildPiece(def);
  mesh.scale.setScalar(0.01);
  tower.add(mesh);
  const cur = {
    def, mesh, pattern: pats[(Math.random() * pats.length) | 0], speed: base * (0.92 + Math.random() * 0.16),
    u: Math.random() < 0.5 ? 0 : 0.5, dir: 1, flip: 0.6 + Math.random(), x: 0, y: S.topY + HOVER,
    pop: 0, dropping: false, vy: 0, lucky: S.placed >= 2 && Math.random() < 0.09, fx: null,
  };
  if (cur.lucky) {
    cur.fx = new THREE.Group();
    const geo = new THREE.OctahedronGeometry(0.11);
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
  moveCur(0);
}

function moveCur(dt) {
  const c = S.cur;
  let du = c.speed / (4 * R);
  if (c.pattern === 'burst') du *= 0.5 + 0.5 * (1 + Math.sin(S.time * 3.2));
  if (c.pattern === 'feint') {
    c.flip -= dt;
    if (c.flip <= 0) { c.dir *= -1; c.flip = 0.5 + Math.random() * 0.9; }
  }
  c.u = (((c.u + c.dir * du * dt) % 1) + 1) % 1;
  let v = c.pattern === 'sine' ? -Math.cos(c.u * Math.PI * 2) : 1 - 4 * Math.abs(c.u - 0.5);
  if (c.pattern === 'dash') v = Math.sign(v) * (1 - Math.pow(1 - Math.abs(v), 3));
  c.x = top().x + R * v;
  c.y = S.topY + HOVER + Math.sin(S.time * 4) * 0.05;
}

export function tap() {
  const c = S.cur;
  if (S.mode !== 'play' || S.paused || !c || c.dropping) return false;
  c.dropping = true;
  c.vy = -7;
  sfx('drop');
  return true;
}

// Test/automation aid: park the sliding piece at an offset from the tower top.
export function debugAlign(dx) {
  if (S.cur && !S.cur.dropping) { S.cur.x = top().x + dx; S.cur.dropping = true; S.cur.vy = -7; return true; }
  return false;
}

function screenPos(x, y) {
  v3.set(x, y, 0).project(camera);
  return [(v3.x * 0.5 + 0.5) * W, (-v3.y * 0.5 + 0.5) * H];
}

function land() {
  const c = S.cur, below = top();
  S.cur = null;
  if (c.fx) c.mesh.remove(c.fx);
  c.mesh.scale.setScalar(1);
  const dx = c.x - below.x, adx = Math.abs(dx), dir = Math.sign(dx) || 1;

  if (adx > below.hw * EDGE) {
    // Missed the support: the piece tips over the edge (or plunges straight past).
    const touching = adx < below.hw + c.def.hw;
    c.mesh.position.set(c.x, S.topY, 0);
    S.falling.push({ mesh: c.mesh, vx: touching ? dir * 2.6 : 0, vy: touching ? 2.5 : -9, vr: touching ? dir * (4 + Math.random() * 2) : dir * 1.5 });
    S.combo = 0;
    S.lives--;
    S.livesLost++;
    cam.shake = 0.55;
    sfx('miss');
    cb.haptic([70, 40, 70]);
    emit(10, c.x, S.topY, 0, { colors: ['#ffffff', '#f3ecdc'], speed: 3, up: 3 });
    const [sx, sy] = screenPos(c.x, S.topY + 0.6);
    cb.float('MISS', sx, sy, 'bad');
    cb.hud(S);
    if (S.lives <= 0) {
      S.mode = 'over';
      after(0.9, () => { sfx('lose'); cb.lose(result()); });
    } else {
      after(0.45, () => { if (S.mode === 'play') spawn(); });
    }
    return;
  }

  const perfect = adx <= PERFECT;
  if (perfect) c.x = below.x;
  const y = S.topY;
  c.mesh.position.set(c.x, y, 0);
  S.stack.push({ mesh: c.mesh, x: c.x, y, hw: c.def.hw, h: c.def.h, def: c.def, sqT: 0, sqA: 1 });
  for (let i = S.stack.length - 2, k = 0; i >= 0 && k < 3; i--, k++) { S.stack[i].sqT = 0; S.stack[i].sqA = 0.3 - k * 0.08; }
  S.topY += c.def.h;
  S.placed++;
  const [sx, sy] = screenPos(c.x, S.topY + 0.5);
  let gained = 0;

  if (perfect) {
    S.combo++;
    S.perfects++;
    S.bestCombo = Math.max(S.bestCombo, S.combo);
    S.score += 20 + 10 * Math.min(S.combo, 8);
    gained += 1;
    ring(c.x, S.topY);
    emit(26, c.x, S.topY, 0, { colors: ['#ffe27a', '#ffffff', '#ffb84a'], speed: 5, up: 3.5, grav: 7, life: 0.8, spread: c.def.hw * 0.7 });
    cam.shake = 0.16;
    sfx('perfect', S.combo);
    cb.haptic(25);
    cb.float(S.combo > 1 ? `PERFECT ×${S.combo}` : 'PERFECT', sx, sy, 'perfect');
    if (S.combo % 5 === 0 && S.lives < MAX_LIVES) {
      S.lives++;
      sfx('life');
      cb.float('+1 LIFE', sx, sy - 44, 'life');
    }
  } else {
    S.combo = 0;
    S.score += 10;
    emit(9, c.x, y, 0, { colors: ['#ffffff', '#f3ecdc'], speed: 2.5, up: 1.6, life: 0.5, spread: c.def.hw * 0.8 });
    cam.shake = 0.07;
    sfx('land');
    cb.haptic(12);
    cb.float(adx > below.hw * 0.6 ? 'CLOSE!' : '+10', sx, sy, adx > below.hw * 0.6 ? 'warn' : 'plain');
  }
  if (c.lucky) {
    gained += 5;
    sfx('coin');
    emit(18, c.x, S.topY, 0, { colors: ['#ffd84a', '#fff1a8'], speed: 4, up: 5, grav: 12, life: 0.9 });
    cb.float('LUCKY +5', sx, sy - 70, 'coin');
  }
  if (c.def.bonus) gained += c.def.bonus;
  S.coins += gained;
  cb.hud(S);

  if (S.cfg.target && S.placed >= S.cfg.target) {
    S.mode = 'win';
    sfx('win');
    cb.haptic([30, 50, 30, 50, 80]);
    const confetti = ['#ff5e7a', '#ffd84a', '#5ee0a0', '#5eb8ff', '#c98bff', '#ffffff'];
    for (let i = 0; i < 6; i++) {
      after(i * 0.28, () => emit(46, cam.x + (Math.random() - 0.5) * 3, S.topY + 1 + Math.random() * 2, 0, { colors: confetti, speed: 7, up: 7, grav: 9, life: 1.6, spread: 0.5 }));
    }
    after(1.9, () => cb.win(result()));
  } else {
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

  const c = S.cur;
  if (c) {
    if (c.pop < 1) {
      c.pop = Math.min(1, c.pop + dt / 0.2);
      const k = c.pop - 1;
      c.mesh.scale.setScalar(Math.max(0.01, 1 + 2.2 * k * k * k + 1.2 * k * k));
    }
    if (c.fx) c.fx.rotation.y += dt * 4;
    if (c.dropping) {
      c.vy -= GRAV * dt;
      c.y += c.vy * dt;
      if (c.y <= S.topY) { c.y = S.topY; land(); }
    } else if (S.mode === 'play') {
      moveCur(dt);
    }
    if (S.cur === c) c.mesh.position.set(c.x, c.y, 0);
  }

  for (let i = S.falling.length - 1; i >= 0; i--) {
    const f = S.falling[i];
    f.vy -= GRAV * 0.45 * dt;
    f.mesh.position.x += f.vx * dt;
    f.mesh.position.y += f.vy * dt;
    f.mesh.rotation.z -= f.vr * dt;
    if (f.mesh.position.y < cam.y - 16) { tower.remove(f.mesh); S.falling.splice(i, 1); }
  }

  const showAll = S.mode === 'win' || S.mode === 'idle';
  for (let i = S.stack.length - 1; i >= 0; i--) {
    const p = S.stack[i];
    p.mesh.visible = showAll || p.y > S.topY - 15;
    if (p.sqT < 0.7) {
      p.sqT += dt;
      const k = p.sqT >= 0.7 ? 0 : Math.exp(-7 * p.sqT) * Math.cos(20 * p.sqT) * p.sqA;
      p.mesh.scale.set(1 + 0.16 * k, 1 - 0.28 * k, 1 + 0.16 * k);
    }
  }
  updateParticles(dt);
}

function updateCamera(dt) {
  let tx, ty, td;
  if (S.mode === 'idle') {
    cam.yaw += dt * 0.3;
    tx = 0; ty = S.topY * 0.5 + 0.2; td = Math.max(8.5, camDist * 0.6);
  } else if (S.mode === 'win') {
    cam.yaw += dt * 0.45;
    tx = S.stack.length ? (S.stack[0].x + top().x) / 2 : 0;
    ty = S.topY * 0.5;
    td = Math.max(camDist * 0.7, ((S.topY + 4) / (2 * TAN)) * 1.08);
  } else {
    tx = top().x; ty = S.topY + 1.3; td = camDist;
  }
  const k = 1 - Math.exp(-dt * 5);
  cam.x += (tx - cam.x) * k;
  cam.y += (ty - cam.y) * k;
  cam.d += (td - cam.d) * (1 - Math.exp(-dt * 2.5));
  cam.shake *= Math.exp(-dt * 9);
  const sx = (Math.random() - 0.5) * cam.shake, sy = (Math.random() - 0.5) * cam.shake;
  camera.position.set(cam.x + Math.sin(cam.yaw) * cam.d + sx, cam.y + cam.d * 0.28 + sy, Math.cos(cam.yaw) * cam.d);
  camera.lookAt(cam.x + sx, cam.y + sy, 0);
  sun.position.set(cam.x + 2.5, Math.max(cam.y + 12, S.topY + 6), 7);
  sun.target.position.set(cam.x, cam.y - 1, 0);
  sun.target.updateMatrixWorld();
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.033, Math.max(0, (now - lastT) / 1000));
  lastT = now;
  if (!S.render) return;
  if (!S.paused) update(dt);
  updateCamera(S.paused ? 0 : dt);
  renderer.render(scene, camera);
}
