// Procedural kawaii clay-style sushi. Every piece is a Group whose origin sits at its bottom centre
// and whose face looks towards +Z (the camera).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const PAL = {
  rice: '#fff5e6', nori: '#3b3a36', salmon: '#f9a162', tuna: '#f0607a', tamago: '#f8d454', ebi: '#f9a79a',
  unagi: '#a5623a', avocado: '#b9d36a', cucumber: '#9ad27a', roe: '#f4703d', uni: '#f5b24a', crab: '#f58a7a',
  ink: '#4a332b', cream: '#fff5e6', blush: '#ff9db0', gold: '#ffd257',
};

const clayMats = {};
export function clay(color, extra) {
  const key = color + (extra ? JSON.stringify(extra) : '');
  return clayMats[key] || (clayMats[key] = new THREE.MeshStandardMaterial({ color, roughness: 0.88, ...extra }));
}

function texture(draw) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  draw(c.getContext('2d'), 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Soft diagonal stripes, like the marbling on a slice of salmon.
function stripeTex(base, line, { width = 12, gap = 44, angle = 0.5 } = {}) {
  return texture((g, s) => {
    g.fillStyle = base;
    g.fillRect(0, 0, s, s);
    g.translate(s / 2, s / 2);
    g.rotate(angle);
    g.strokeStyle = line;
    g.lineWidth = width;
    g.lineCap = 'round';
    for (let x = -s; x <= s; x += gap) { g.beginPath(); g.moveTo(x, -s); g.lineTo(x, s); g.stroke(); }
  });
}

function dotTex(base, colors, n, r) {
  return texture((g, s) => {
    g.fillStyle = base;
    g.fillRect(0, 0, s, s);
    let a = 7;
    const rnd = () => { a = (a * 16807) % 2147483647; return a / 2147483647; };
    for (let i = 0; i < n; i++) {
      g.fillStyle = colors[i % colors.length];
      g.beginPath();
      g.arc(rnd() * s, rnd() * s, r * (0.7 + rnd() * 0.6), 0, Math.PI * 2);
      g.fill();
    }
  });
}

let M = null;
function mats() {
  if (M) return M;
  const map = (t, extra) => new THREE.MeshStandardMaterial({ map: t, roughness: 0.85, ...extra });
  M = {
    salmon: map(stripeTex(PAL.salmon, '#fdd0ab')),
    tuna: map(stripeTex(PAL.tuna, '#f88fa0', { width: 7, gap: 52 })),
    ebi: map(stripeTex('#fde3da', PAL.ebi, { width: 22, gap: 50, angle: 0 })),
    tamago: map(stripeTex(PAL.tamago, '#f2bf3c', { width: 5, gap: 60, angle: Math.PI / 2 })),
    unagi: map(stripeTex(PAL.unagi, '#7c4526', { width: 9, gap: 46, angle: 0.25 }), { roughness: 0.45 }),
    avocado: map(stripeTex(PAL.avocado, '#93b84a', { width: 10, gap: 40, angle: 0 })),
    rainbow: map(texture((g, s) => {
      const cols = [PAL.tuna, PAL.salmon, '#fff0df', PAL.avocado, PAL.salmon, PAL.tuna, '#fff0df', PAL.avocado];
      cols.forEach((c, i) => { g.fillStyle = c; g.fillRect((i * s) / 8, 0, s / 8 + 1, s); });
    })),
    tobiko: map(dotTex(PAL.rice, ['#f98a3c', '#fbb04e'], 260, 5)),
    sesame: map(dotTex(PAL.rice, ['#57443a', '#e8c88f'], 110, 5)),
    ika: map(stripeTex('#fdfaf4', '#e9e1d4', { width: 4, gap: 22, angle: 0.8 })),
    tako: map(stripeTex('#fbeef1', '#c9668e', { width: 16, gap: 128, angle: Math.PI / 2 })),
    saba: map(stripeTex('#9db9cf', '#edf4f8', { width: 9, gap: 34, angle: 0.9 }), { roughness: 0.5 }),
    wagyu: map(stripeTex('#dc5570', '#ffdfe2', { width: 5, gap: 20, angle: 0.7 })),
    caviar: clay('#2b2b36', { roughness: 0.2 }),
    roe: clay(PAL.roe, { roughness: 0.25, emissive: '#c23a10', emissiveIntensity: 0.25 }),
    gold: clay(PAL.gold, { roughness: 0.35, metalness: 0.25, emissive: '#b9820a', emissiveIntensity: 0.4 }),
  };
  return M;
}

function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// Cylinder with soft rounded rims, origin at the bottom.
const cylCache = {};
export function roundCyl(r, h, b = 0.08) {
  const key = `${r}|${h}|${b}`;
  if (cylCache[key]) return cylCache[key];
  const pts = [new THREE.Vector2(0, 0), new THREE.Vector2(r - b, 0)];
  for (let i = 1; i <= 6; i++) { const a = (i / 6) * Math.PI / 2; pts.push(new THREE.Vector2(r - b + Math.sin(a) * b, b - Math.cos(a) * b)); }
  for (let i = 0; i <= 6; i++) { const a = (i / 6) * Math.PI / 2; pts.push(new THREE.Vector2(r - b + Math.cos(a) * b, h - b + Math.sin(a) * b)); }
  pts.push(new THREE.Vector2(0, h));
  return (cylCache[key] = new THREE.LatheGeometry(pts, 40));
}

// Rounded slab whose ends droop, like fish draped over rice.
let drapeGeo = null;
function drape() {
  if (drapeGeo) return drapeGeo;
  drapeGeo = new RoundedBoxGeometry(1.78, 0.26, 0.96, 6, 0.13);
  const p = drapeGeo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const over = Math.max(0, Math.abs(p.getX(i)) - 0.45);
    p.setY(i, p.getY(i) - over * over * 0.42);
  }
  drapeGeo.computeVertexNormals();
  return drapeGeo;
}

const G = {};
function geos() {
  if (G.eye) return G;
  G.eye = new THREE.SphereGeometry(0.07, 14, 10);
  G.shine = new THREE.SphereGeometry(0.024, 8, 6);
  G.blush = new THREE.SphereGeometry(0.085, 12, 8);
  G.smile = new THREE.TorusGeometry(0.055, 0.017, 8, 14, Math.PI);
  G.rice = new RoundedBoxGeometry(1.5, 0.52, 0.86, 6, 0.25);
  G.slab = new RoundedBoxGeometry(1.7, 0.26, 0.94, 6, 0.12);
  G.band = new RoundedBoxGeometry(0.34, 0.74, 1.0, 3, 0.06);
  G.pearl = new THREE.SphereGeometry(0.115, 14, 10);
  G.chunk = new THREE.SphereGeometry(0.2, 14, 10);
  G.riceBox = new RoundedBoxGeometry(1.56, 0.46, 0.9, 3, 0.07);
  G.leaf = new RoundedBoxGeometry(1.62, 0.06, 1.0, 2, 0.03);
  G.flake = new THREE.OctahedronGeometry(0.07);
  G.pouch = new RoundedBoxGeometry(1.3, 0.62, 0.86, 6, 0.28);
  G.pouchRice = new RoundedBoxGeometry(0.95, 0.14, 0.55, 4, 0.07);
  G.ball = new THREE.SphereGeometry(0.6, 28, 20);
  G.cap = new THREE.SphereGeometry(0.615, 28, 12, 0, Math.PI * 2, 0, Math.PI * 0.4);
  G.bit = new THREE.SphereGeometry(0.05, 8, 6);
  return G;
}

// Kawaii face on the +Z side. `depth(x)` gives the surface z at a horizontal offset.
function face(g, { y, depth, dark = true, spread = 0.2, smile = true, smileZ }) {
  const q = geos();
  const feat = clay(dark ? PAL.ink : PAL.cream);
  for (const sx of [-1, 1]) {
    const ex = sx * spread;
    const eye = mesh(q.eye, feat, ex, y, depth(ex) - 0.012);
    eye.scale.z = 0.45;
    eye.name = 'eye';
    eye.castShadow = false;
    g.add(eye);
    const sh = mesh(q.shine, clay(dark ? '#ffffff' : PAL.ink), ex + 0.022, y + 0.026, depth(ex) + 0.018);
    sh.castShadow = false;
    sh.name = 'shine';
    g.add(sh);
    const bx = sx * (spread + 0.17);
    const bl = mesh(q.blush, clay(PAL.blush), bx, y - 0.085, depth(bx) - 0.02);
    bl.scale.set(1.15, 0.7, 0.3);
    bl.castShadow = false;
    g.add(bl);
  }
  if (smile) {
    const s = mesh(q.smile, feat, 0, y - 0.035, (smileZ ?? depth(0)) + 0.004);
    s.rotation.z = Math.PI;
    s.castShadow = false;
    g.add(s);
  }
}

const flat = (z) => () => z;
const round = (rx, rz) => (x) => rz * Math.sqrt(Math.max(0, 1 - (x / rx) * (x / rx)));

function flakes(g, y) {
  for (const [x, z] of [[0.18, 0.05], [-0.2, -0.1]]) { const f = mesh(geos().flake, mats().gold, x, y, z); f.rotation.set(0.5, x * 9, 0.3); g.add(f); }
}

function nigiri({ top, band, tail, flatTop, leaf, boxy, flake }) {
  const q = geos();
  const g = new THREE.Group();
  g.add(boxy ? mesh(q.riceBox, clay(PAL.rice), 0, 0.23, 0) : mesh(q.rice, clay(PAL.rice), 0, 0.26, 0));
  if (leaf) g.add(mesh(q.leaf, clay('#7cc86a'), 0, 0.47, 0));
  g.add(mesh(flatTop ? q.slab : drape(), top, 0, 0.56, 0));
  if (band) g.add(mesh(q.band, clay(PAL.nori), 0, 0.37, 0));
  if (flake) flakes(g, 0.72);
  if (tail) {
    for (const z of [-0.16, 0.16]) {
      const t = mesh(q.chunk, clay('#f47a68'), 1.0, 0.5, z);
      t.scale.set(1.5, 0.35, 0.8);
      t.rotation.y = z > 0 ? -0.5 : 0.5;
      g.add(t);
    }
  }
  face(g, { y: 0.25, depth: flat(boxy ? 0.45 : 0.43), spread: band ? 0.36 : 0.2, smileZ: band ? 0.5 : undefined, dark: true });
  if (band) g.children[g.children.length - 1].material = clay(PAL.cream);
  return g;
}

function inari() {
  const q = geos();
  const g = new THREE.Group();
  g.add(mesh(q.pouch, clay('#e0a455'), 0, 0.31, 0));
  g.add(mesh(q.pouchRice, clay(PAL.rice), 0, 0.62, 0));
  for (const [x, z] of [[-0.2, 0.05], [0.05, -0.08], [0.25, 0.06]]) g.add(mesh(q.bit, clay(PAL.ink), x, 0.69, z));
  face(g, { y: 0.29, depth: flat(0.43), dark: true });
  return g;
}

function temari(top) {
  const q = geos();
  const g = new THREE.Group();
  const ball = mesh(q.ball, clay(PAL.rice), 0, 0.35, 0);
  ball.scale.y = 0.585;
  g.add(ball);
  const cap = mesh(q.cap, top, 0, 0.35, 0);
  cap.scale.y = 0.6;
  g.add(cap);
  const dot = mesh(q.pearl, clay(PAL.avocado), 0, 0.7, 0);
  dot.scale.set(1.2, 0.45, 1.2);
  g.add(dot);
  face(g, { y: 0.27, depth: round(0.59, 0.59), dark: true });
  return g;
}

function fillings(g, r, y, colors) {
  const n = colors.length;
  colors.forEach((c, i) => {
    const a = (i / n) * Math.PI * 2 + 0.5;
    const d = n === 1 ? 0 : r * (n > 3 ? 0.36 : 0.3);
    const fr = n === 1 ? r * 0.4 : r * (n > 3 ? 0.24 : 0.3);
    g.add(mesh(roundCyl(+fr.toFixed(3), 0.07, 0.03), clay(c), Math.cos(a) * d, y, Math.sin(a) * d));
  });
}

function maki({ r, fill, wrap, dark = false }) {
  const g = new THREE.Group();
  g.add(mesh(roundCyl(r, 0.62, 0.09), wrap || clay(PAL.nori)));
  g.add(mesh(roundCyl(+(r * 0.84).toFixed(3), 0.06, 0.03), clay(PAL.rice), 0, 0.59, 0));
  fillings(g, r, 0.6, fill);
  face(g, { y: 0.3, depth: round(r, r), dark });
  return g;
}

function insideOut({ r, wrap, fill, top, tempura }) {
  const g = new THREE.Group();
  g.add(mesh(roundCyl(r, 0.62, 0.1), wrap));
  if (top) {
    g.add(mesh(roundCyl(r, 0.14, 0.07), top, 0, 0.57, 0));
    for (let i = -1; i <= 1; i++) { const p = mesh(geos().pearl, mats().roe, i * 0.2, 0.74, 0.02 * i); p.scale.setScalar(0.75); g.add(p); }
  } else {
    g.add(mesh(roundCyl(+(r * 0.6).toFixed(3), 0.05, 0.02), clay(PAL.nori), 0, 0.59, 0));
    fillings(g, r * 0.62, 0.6, fill);
  }
  if (tempura) {
    const t = mesh(geos().chunk, clay('#f47a68'), 0.12, 0.72, -0.12);
    t.scale.set(1.3, 0.45, 0.8);
    t.rotation.z = 0.35;
    g.add(t);
  }
  face(g, { y: 0.29, depth: round(r, r), dark: true });
  return g;
}

function gunkan(kind) {
  const q = geos();
  const g = new THREE.Group();
  const body = mesh(roundCyl(0.6, 0.52, 0.09), clay(PAL.nori));
  body.scale.set(1.2, 1, 0.85);
  g.add(body);
  let a = 3;
  const rnd = () => { a = (a * 16807) % 2147483647; return a / 2147483647; };
  if (kind === 'uni' || kind === 'negitoro') {
    for (let i = 0; i < 4; i++) {
      const l = mesh(q.chunk, clay(kind === 'uni' ? PAL.uni : '#f79bab'), -0.39 + i * 0.26, 0.56, i % 2 ? 0.04 : -0.04);
      l.scale.set(0.7, 0.55, 1.9);
      g.add(l);
    }
    if (kind === 'negitoro') for (let i = 0; i < 7; i++) g.add(mesh(q.bit, clay('#7cc86a'), (rnd() - 0.5) * 0.8, 0.68, (rnd() - 0.5) * 0.4));
  } else {
    const mat = kind === 'caviar' ? mats().caviar : mats().roe;
    for (let i = 0; i < 20; i++) {
      const ang = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * 0.46;
      g.add(mesh(q.pearl, mat, Math.cos(ang) * d * 1.2, 0.53 + rnd() * 0.05, Math.sin(ang) * d * 0.85));
    }
    if (kind === 'caviar') flakes(g, 0.72);
  }
  face(g, { y: 0.25, depth: round(0.72, 0.51), dark: false });
  return g;
}

// hw / hd: half extents along the piece's long and short side. Round pieces turn to face the camera.
const NIGIRI = { hw: 0.78, hd: 0.45 }, GUNKAN = { hw: 0.72, hd: 0.51, h: 0.66 };
const roll = (r) => ({ hw: r, hd: r, round: true });
export const PIECES = [
  { id: 'tekka', name: 'Tekka Maki', desc: 'Classic tuna roll', ...roll(0.62), h: 0.66, unlock: 1, build: () => maki({ r: 0.62, fill: [PAL.tuna] }) },
  { id: 'sake', name: 'Salmon Nigiri', desc: 'Buttery salmon on rice', ...NIGIRI, h: 0.67, unlock: 1, build: () => nigiri({ top: mats().salmon }) },
  { id: 'kappa', name: 'Kappa Maki', desc: 'Crunchy cucumber roll', ...roll(0.54), h: 0.66, unlock: 2, build: () => maki({ r: 0.54, fill: [PAL.cucumber] }) },
  { id: 'maguro', name: 'Tuna Nigiri', desc: 'Deep red maguro', ...NIGIRI, h: 0.67, unlock: 4, build: () => nigiri({ top: mats().tuna }) },
  { id: 'tamago', name: 'Tamago Nigiri', desc: 'Sweet omelette with nori', ...NIGIRI, h: 0.7, unlock: 6, build: () => nigiri({ top: mats().tamago, band: true, flatTop: true }) },
  { id: 'ebi', name: 'Ebi Nigiri', desc: 'Shrimp with a tail', ...NIGIRI, h: 0.67, unlock: 9, build: () => nigiri({ top: mats().ebi, tail: true }) },
  { id: 'inari', name: 'Inari', desc: 'Sweet tofu pouch', hw: 0.65, hd: 0.43, h: 0.69, unlock: 12, build: () => inari() },
  { id: 'california', name: 'California Roll', desc: 'Inside-out with tobiko', ...roll(0.7), h: 0.66, unlock: 15, build: () => insideOut({ r: 0.7, wrap: mats().tobiko, fill: [PAL.crab, PAL.avocado, PAL.tamago] }) },
  { id: 'ikura', name: 'Ikura Gunkan', desc: 'Battleship of salmon roe', ...GUNKAN, unlock: 18, build: () => gunkan('ikura') },
  { id: 'ika', name: 'Ika Nigiri', desc: 'Squid on a shiso leaf', ...NIGIRI, h: 0.67, unlock: 21, build: () => nigiri({ top: mats().ika, leaf: true }) },
  { id: 'temari', name: 'Temari', desc: 'Little sushi ball', ...roll(0.52), h: 0.7, unlock: 24, build: () => temari(mats().salmon) },
  { id: 'dragon', name: 'Dragon Roll', desc: 'Avocado scales on top', ...roll(0.72), h: 0.72, unlock: 27, build: () => insideOut({ r: 0.72, wrap: mats().sesame, top: mats().avocado }) },
  { id: 'oshi', name: 'Saba Oshi', desc: 'Pressed mackerel block', ...NIGIRI, h: 0.69, unlock: 30, build: () => nigiri({ top: mats().saba, flatTop: true, boxy: true }) },
  { id: 'negitoro', name: 'Negitoro Gunkan', desc: 'Minced tuna and scallion', ...GUNKAN, unlock: 33, build: () => gunkan('negitoro') },
  { id: 'philly', name: 'Philly Roll', desc: 'Wrapped in salmon', ...roll(0.7), h: 0.66, unlock: 37, build: () => insideOut({ r: 0.7, wrap: mats().salmon, fill: ['#fffbe8', PAL.cucumber] }) },
  { id: 'futo', name: 'Futomaki', desc: 'The big festival roll', ...roll(0.86), h: 0.66, unlock: 41, build: () => maki({ r: 0.86, fill: [PAL.tamago, PAL.cucumber, '#ffa9bd', PAL.salmon, '#b98a62'] }) },
  { id: 'tempura', name: 'Tempura Roll', desc: 'Crispy shrimp inside', ...roll(0.74), h: 0.72, unlock: 45, build: () => insideOut({ r: 0.74, wrap: mats().sesame, fill: ['#eebf62', PAL.avocado], tempura: true }) },
  { id: 'unagi', name: 'Unagi Nigiri', desc: 'Glazed eel · +1 coin each', ...NIGIRI, h: 0.7, price: 150, bonus: 1, build: () => nigiri({ top: mats().unagi, band: true, flatTop: true }) },
  { id: 'uni', name: 'Uni Gunkan', desc: 'Sea urchin · +1 coin each', ...GUNKAN, price: 300, bonus: 1, build: () => gunkan('uni') },
  { id: 'tako', name: 'Tako Nigiri', desc: 'Octopus · +1 coin each', ...NIGIRI, h: 0.7, price: 400, bonus: 1, build: () => nigiri({ top: mats().tako, band: true, flatTop: true }) },
  { id: 'rainbow', name: 'Rainbow Roll', desc: 'Every fish at once · +2 coins', ...roll(0.72), h: 0.72, price: 500, bonus: 2, build: () => insideOut({ r: 0.72, wrap: mats().sesame, top: mats().rainbow }) },
  { id: 'wagyu', name: 'Wagyu Nigiri', desc: 'Marbled beef, gold leaf · +2 coins', ...NIGIRI, h: 0.69, price: 650, bonus: 2, build: () => nigiri({ top: mats().wagyu, flake: true }) },
  { id: 'gold', name: 'Golden Maki', desc: 'Pure luxury · +3 coins', ...roll(0.62), h: 0.66, price: 800, bonus: 3, build: () => maki({ r: 0.62, wrap: mats().gold, fill: ['#fff3bf'], dark: true }) },
  { id: 'caviar', name: 'Caviar Gunkan', desc: 'Black pearls, gold leaf · +4 coins', ...GUNKAN, price: 1000, bonus: 4, build: () => gunkan('caviar') },
];

const protos = {};
export function buildPiece(def) {
  if (!protos[def.id]) protos[def.id] = def.build();
  const m = protos[def.id].clone();
  m.userData.eyes = m.children.filter((c) => c.name === 'eye');
  m.userData.shines = m.children.filter((c) => c.name === 'shine');
  return m;
}
