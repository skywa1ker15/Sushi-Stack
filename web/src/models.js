// Procedural 3D sushi models. Every piece is a Group whose origin sits at its bottom centre.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvasTex(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  draw(g, size, seeded(size * 31 + draw.length * 7 + 11));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function dots(g, s, rnd, n, colors, rMin, rMax) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = colors[(rnd() * colors.length) | 0];
    g.beginPath();
    g.ellipse(rnd() * s, rnd() * s, rMin + rnd() * (rMax - rMin), (rMin + rnd() * (rMax - rMin)) * 0.6, rnd() * Math.PI, 0, Math.PI * 2);
    g.fill();
  }
}

function drawRice(g, s, rnd) {
  g.fillStyle = '#f6f1e6';
  g.fillRect(0, 0, s, s);
  for (let i = 0; i < 520; i++) {
    const x = rnd() * s, y = rnd() * s, a = rnd() * Math.PI;
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.fillStyle = 'rgba(176,160,132,0.35)';
    g.beginPath(); g.ellipse(1, 1.5, 7, 3.4, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = rnd() > 0.5 ? '#ffffff' : '#fbf8f1';
    g.beginPath(); g.ellipse(0, 0, 7, 3.4, 0, 0, Math.PI * 2); g.fill();
    g.restore();
  }
}

function stripes(g, s, base, line, width, gap, angle) {
  g.fillStyle = base;
  g.fillRect(0, 0, s, s);
  g.save();
  g.translate(s / 2, s / 2);
  g.rotate(angle);
  g.strokeStyle = line;
  g.lineWidth = width;
  for (let x = -s; x <= s; x += gap) {
    g.beginPath(); g.moveTo(x, -s); g.lineTo(x, s); g.stroke();
  }
  g.restore();
}

let M = null; // materials, created lazily (needs a DOM)
function mats() {
  if (M) return M;
  const std = (map, roughness = 0.75, extra = {}) => new THREE.MeshStandardMaterial({ map, roughness, ...extra });
  M = {
    rice: std(canvasTex(256, drawRice), 0.9),
    riceTobiko: std(canvasTex(256, (g, s, r) => { drawRice(g, s, r); dots(g, s, r, 420, ['#ff7a1a', '#ff9a3c', '#ff5e0e'], 2.5, 4); }), 0.8),
    riceSesame: std(canvasTex(256, (g, s, r) => { drawRice(g, s, r); dots(g, s, r, 150, ['#2a2018', '#e2c58f', '#caa76a'], 2.5, 4.5); }), 0.9),
    nori: std(canvasTex(256, (g, s, r) => {
      g.fillStyle = '#15231b'; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 260; i++) {
        g.strokeStyle = r() > 0.5 ? 'rgba(70,110,82,0.28)' : 'rgba(4,10,7,0.4)';
        g.lineWidth = 1 + r() * 2;
        const x = r() * s, y = r() * s;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 50, y + (r() - 0.5) * 16); g.stroke();
      }
    }), 0.6),
    salmon: std(canvasTex(256, (g, s) => stripes(g, s, '#ff8442', 'rgba(255,232,214,0.9)', 7, 34, 0.5)), 0.45),
    tuna: std(canvasTex(256, (g, s) => stripes(g, s, '#c9243a', 'rgba(255,140,150,0.4)', 4, 30, 0.45)), 0.4),
    ebi: std(canvasTex(256, (g, s) => stripes(g, s, '#fff0e6', '#ff8660', 16, 40, 0)), 0.5),
    tamago: std(canvasTex(256, (g, s) => stripes(g, s, '#ffd447', 'rgba(232,170,30,0.55)', 4, 26, Math.PI / 2)), 0.7),
    unagi: std(canvasTex(256, (g, s, r) => {
      stripes(g, s, '#7c3a12', 'rgba(40,14,2,0.5)', 5, 26, 0.2);
      dots(g, s, r, 70, ['#f3e2b8', '#fff4d6'], 3, 5);
    }), 0.25),
    avocado: std(canvasTex(256, (g, s) => stripes(g, s, '#bcdc6c', '#86b93a', 9, 30, 0)), 0.6),
    rainbow: std(canvasTex(256, (g, s) => {
      const cols = ['#c9243a', '#ff8442', '#fff2e2', '#9fcf50', '#ff8442', '#c9243a', '#fff2e2', '#9fcf50'];
      cols.forEach((c, i) => { g.fillStyle = c; g.fillRect((i * s) / 8, 0, s / 8 + 1, s); });
      g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 3;
      for (let i = 1; i < 8; i++) { g.beginPath(); g.moveTo((i * s) / 8, 0); g.lineTo((i * s) / 8, s); g.stroke(); }
    }), 0.4),
    wood: std(canvasTex(256, (g, s, r) => {
      g.fillStyle = '#dca76c'; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 70; i++) {
        g.strokeStyle = `rgba(150,96,48,${0.12 + r() * 0.2})`;
        g.lineWidth = 1 + r() * 3;
        const y = r() * s;
        g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(s * 0.3, y + r() * 10 - 5, s * 0.6, y + r() * 10 - 5, s, y + r() * 6 - 3); g.stroke();
      }
    }), 0.65),
    table: new THREE.MeshStandardMaterial({ color: '#4c3024', roughness: 0.8 }),
    roe: new THREE.MeshStandardMaterial({ color: '#ff6a14', roughness: 0.15, emissive: '#b33400', emissiveIntensity: 0.35 }),
    uni: new THREE.MeshStandardMaterial({ color: '#f0a92e', roughness: 0.5 }),
    gold: new THREE.MeshStandardMaterial({ color: '#ffd04a', roughness: 0.28, metalness: 0.35, emissive: '#a86e00', emissiveIntensity: 0.45 }),
    goldCore: new THREE.MeshStandardMaterial({ color: '#fff6c4', roughness: 0.3, emissive: '#ffcf40', emissiveIntensity: 0.5 }),
    tail: new THREE.MeshStandardMaterial({ color: '#ff5a36', roughness: 0.5 }),
    dark: new THREE.MeshStandardMaterial({ color: '#2a1a12', roughness: 0.5 }),
    soy: new THREE.MeshStandardMaterial({ color: '#1c0d07', roughness: 0.1 }),
    dish: new THREE.MeshStandardMaterial({ color: '#f4f0ea', roughness: 0.3 }),
    wasabi: new THREE.MeshStandardMaterial({ color: '#8fc24a', roughness: 0.9 }),
    ginger: new THREE.MeshStandardMaterial({ color: '#ffb3c0', roughness: 0.6 }),
  };
  return M;
}

const colorMats = {};
function colorMat(c) {
  return colorMats[c] || (colorMats[c] = new THREE.MeshStandardMaterial({ color: c, roughness: 0.55 }));
}

function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function maki({ r, h = 0.6, wrap, inner, innerR = 0.9, fill, fillMat }) {
  const m = mats();
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(r, r, h - 0.06, 40), wrap || m.nori, 0, h / 2, 0));
  g.add(mesh(new THREE.CylinderGeometry(r * innerR, r * innerR, h, 40), inner || m.rice, 0, h / 2, 0));
  const n = fill.length;
  fill.forEach((c, i) => {
    const fr = n === 1 ? r * 0.36 : r * (n > 3 ? 0.2 : 0.24);
    const a = (i / n) * Math.PI * 2 + 0.4;
    const d = n === 1 ? 0 : r * (n > 3 ? 0.34 : 0.28);
    g.add(mesh(new THREE.CylinderGeometry(fr, fr, h + 0.03, 20), fillMat || colorMat(c), Math.cos(a) * d, h / 2, Math.sin(a) * d));
  });
  return g;
}

function nigiri({ top, band, tail }) {
  const m = mats();
  const g = new THREE.Group();
  g.add(mesh(new RoundedBoxGeometry(1.5, 0.44, 0.82, 4, 0.2), m.rice, 0, 0.22, 0));
  g.add(mesh(new RoundedBoxGeometry(1.72, 0.2, 0.9, 4, 0.09), top, 0, 0.51, 0));
  if (band) g.add(mesh(new RoundedBoxGeometry(0.34, 0.63, 0.96, 2, 0.05), m.nori, 0, 0.315, 0));
  if (tail) {
    for (const z of [-0.14, 0.14]) {
      const t = mesh(new THREE.ConeGeometry(0.24, 0.5, 12), m.tail, 1.02, 0.5, z);
      t.rotation.z = Math.PI / 2;
      t.rotation.y = z > 0 ? -0.35 : 0.35;
      t.scale.set(0.3, 1, 1);
      g.add(t);
    }
  }
  return g;
}

function gunkan(kind) {
  const m = mats();
  const g = new THREE.Group();
  const body = mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.56, 40), m.nori, 0, 0.28, 0);
  body.scale.set(1.2, 1, 0.85);
  g.add(body);
  const rice = mesh(new THREE.CylinderGeometry(0.54, 0.54, 0.04, 40), m.rice, 0, 0.55, 0);
  rice.scale.set(1.2, 1, 0.85);
  g.add(rice);
  const rnd = seeded(kind === 'uni' ? 5 : 9);
  if (kind === 'uni') {
    for (let i = 0; i < 4; i++) {
      const l = mesh(new THREE.SphereGeometry(0.2, 16, 12), m.uni, -0.36 + i * 0.24, 0.59, (rnd() - 0.5) * 0.12);
      l.scale.set(0.75, 0.5, 1.9);
      l.rotation.y = (rnd() - 0.5) * 0.5;
      g.add(l);
    }
  } else {
    const geo = new THREE.SphereGeometry(0.09, 12, 10);
    for (let i = 0; i < 34; i++) {
      const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * 0.5;
      g.add(mesh(geo, m.roe, Math.cos(a) * d * 1.2, 0.56 + rnd() * 0.04, Math.sin(a) * d * 0.85));
    }
  }
  return g;
}

function toppedRoll({ r, wrap, fill, top }) {
  const m = mats();
  const g = maki({ r, h: 0.6, wrap, inner: m.nori, innerR: 0.62, fill });
  g.add(mesh(new THREE.CylinderGeometry(r * 0.98, r * 0.98, 0.08, 40), top, 0, 0.64, 0));
  const geo = new THREE.SphereGeometry(0.075, 12, 10);
  for (let i = 0; i < 5; i++) g.add(mesh(geo, m.roe, (i - 2) * 0.08, 0.7, (i % 2 ? 0.05 : -0.05)));
  return g;
}

export const PIECES = [
  { id: 'tekka', name: 'Tekka Maki', desc: 'Classic tuna roll', hw: 0.62, h: 0.6, unlock: 1, build: () => maki({ r: 0.62, fill: ['#d4233b'] }) },
  { id: 'sake', name: 'Salmon Nigiri', desc: 'Buttery salmon on rice', hw: 0.78, h: 0.61, unlock: 1, build: () => nigiri({ top: mats().salmon }) },
  { id: 'kappa', name: 'Kappa Maki', desc: 'Crunchy cucumber roll', hw: 0.54, h: 0.6, unlock: 2, build: () => maki({ r: 0.54, fill: ['#7cc242'] }) },
  { id: 'maguro', name: 'Tuna Nigiri', desc: 'Deep red maguro', hw: 0.78, h: 0.61, unlock: 4, build: () => nigiri({ top: mats().tuna }) },
  { id: 'tamago', name: 'Tamago Nigiri', desc: 'Sweet omelette with nori', hw: 0.78, h: 0.63, unlock: 7, build: () => nigiri({ top: mats().tamago, band: true }) },
  { id: 'ebi', name: 'Ebi Nigiri', desc: 'Shrimp with a tail', hw: 0.78, h: 0.61, unlock: 10, build: () => nigiri({ top: mats().ebi, tail: true }) },
  { id: 'california', name: 'California Roll', desc: 'Inside-out with tobiko', hw: 0.7, h: 0.6, unlock: 13, build: () => maki({ r: 0.7, wrap: mats().riceTobiko, inner: mats().nori, innerR: 0.62, fill: ['#ff7a59', '#9fcf50', '#fff2e2'] }) },
  { id: 'ikura', name: 'Ikura Gunkan', desc: 'Battleship of salmon roe', hw: 0.72, h: 0.64, unlock: 16, build: () => gunkan('ikura') },
  { id: 'dragon', name: 'Dragon Roll', desc: 'Avocado scales on top', hw: 0.72, h: 0.68, unlock: 20, build: () => toppedRoll({ r: 0.72, wrap: mats().riceSesame, fill: ['#ff7a59', '#7cc242'], top: mats().avocado }) },
  { id: 'futo', name: 'Futomaki', desc: 'The big festival roll', hw: 0.86, h: 0.6, unlock: 25, build: () => maki({ r: 0.86, fill: ['#ffd447', '#7cc242', '#ff9ab0', '#ff8442', '#8a5a36'] }) },
  { id: 'unagi', name: 'Unagi Nigiri', desc: 'Glazed eel · +1 coin each', hw: 0.78, h: 0.63, price: 150, bonus: 1, build: () => nigiri({ top: mats().unagi, band: true }) },
  { id: 'uni', name: 'Uni Gunkan', desc: 'Sea urchin · +1 coin each', hw: 0.72, h: 0.64, price: 300, bonus: 1, build: () => gunkan('uni') },
  { id: 'rainbow', name: 'Rainbow Roll', desc: 'Every fish at once · +2 coins', hw: 0.72, h: 0.68, price: 500, bonus: 2, build: () => toppedRoll({ r: 0.72, wrap: mats().riceSesame, fill: ['#ff7a59', '#7cc242'], top: mats().rainbow }) },
  { id: 'gold', name: 'Golden Maki', desc: 'Pure luxury · +3 coins', hw: 0.62, h: 0.6, price: 800, bonus: 3, build: () => maki({ r: 0.62, wrap: mats().gold, fill: ['#fff6c4'], fillMat: mats().goldCore }) },
];

export const PIECE_BY_ID = Object.fromEntries(PIECES.map((p) => [p.id, p]));

const protos = {};
export function buildPiece(def) {
  if (!protos[def.id]) protos[def.id] = def.build();
  return protos[def.id].clone();
}

// Serving board the tower is built on, plus a little table dressing.
export function buildBoard() {
  const m = mats();
  const g = new THREE.Group();
  g.add(mesh(new RoundedBoxGeometry(4.4, 0.28, 2.6, 3, 0.08), m.wood, 0, -0.14, 0));
  for (const x of [-1.5, 1.5]) g.add(mesh(new THREE.BoxGeometry(0.34, 0.3, 2.4), m.wood, x, -0.43, 0));
  const table = mesh(new THREE.CylinderGeometry(13, 13, 0.4, 64), m.table, 0, -0.78, 0);
  table.castShadow = false;
  g.add(table);
  g.add(mesh(new THREE.CylinderGeometry(0.62, 0.45, 0.16, 32), m.dish, -3.2, -0.5, 1.5));
  g.add(mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.02, 32), m.soy, -3.2, -0.42, 1.5));
  const w = mesh(new THREE.SphereGeometry(0.3, 16, 12), m.wasabi, 3.0, -0.5, 1.4);
  w.scale.set(1, 0.7, 1);
  g.add(w);
  const gi = mesh(new THREE.SphereGeometry(0.34, 16, 12), m.ginger, 3.5, -0.52, 0.8);
  gi.scale.set(1.1, 0.45, 0.9);
  g.add(gi);
  for (const dz of [0, 0.16]) {
    const c = mesh(new THREE.CylinderGeometry(0.035, 0.05, 4.6, 8), m.dark, 0.2, -0.54, 2.2 + dz);
    c.rotation.z = Math.PI / 2;
    c.rotation.y = 0.05;
    g.add(c);
  }
  return g;
}
