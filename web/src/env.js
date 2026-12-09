// Clay-style 3D environments, one per world. Everything here is scenery: it never affects gameplay.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { clay, roundCyl } from './models.js';

const sphere = new THREE.SphereGeometry(1, 18, 12);
const box = new THREE.BoxGeometry(1, 1, 1);

function add(g, geo, mat, x, y, z, sx = 1, sy = sx, sz = sx) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  g.add(m);
  return m;
}

const glow = (c, i = 0.9) => clay(c, { emissive: c, emissiveIntensity: i, roughness: 0.6 });

function lantern(g, x, y, z, s = 1, color = '#f0605a') {
  add(g, sphere, glow(color, 0.55), x, y, z, 0.55 * s, 0.62 * s, 0.55 * s);
  add(g, roundCyl(0.25, 0.12, 0.04), clay('#4a332b'), x, y + 0.56 * s, z, s);
  add(g, roundCyl(0.25, 0.12, 0.04), clay('#4a332b'), x, y - 0.68 * s, z, s);
}

function pole(g, x, z, h, color = '#8a5a3c') {
  add(g, roundCyl(0.1, 1, 0.04), clay(color), x, -0.3, z, 1, h, 1);
}

function tree(g, x, z, h, leaf, leaf2) {
  add(g, roundCyl(0.28, 1, 0.08), clay('#9a6a4c'), x, -0.3, z, 1, h, 1);
  const blobs = [[0, 0, 0, 1.5], [1.1, -0.3, 0.2, 1.1], [-1.1, -0.2, 0.1, 1.15], [0.4, 0.9, -0.2, 1.05], [-0.5, 0.7, 0.3, 0.95]];
  blobs.forEach(([bx, by, bz, r], i) => add(g, sphere, clay(i % 2 ? leaf2 : leaf), x + bx, h + 0.4 + by, z + bz, r, r * 0.85, r));
}

function wasabi(g, x, z) {
  [0.34, 0.26, 0.17, 0.09].forEach((r, i) => add(g, sphere, clay('#a8cf62'), x + (i % 2 ? 0.03 : -0.02), -0.2 + i * 0.17, z, r, r * 0.6, r));
}

function windowTex() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, 64, 256);
  const cols = ['#6ef3ff', '#ff7ad9', '#ffe27a', '#9d8bff'];
  let a = 11;
  const rnd = () => { a = (a * 16807) % 2147483647; return a / 2147483647; };
  for (let y = 6; y < 250; y += 14) for (let x = 6; x < 58; x += 14) {
    if (rnd() < 0.55) { g.fillStyle = cols[(rnd() * cols.length) | 0]; g.fillRect(x, y, 8, 8); }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const WORLD_ENV = [
  { // Sushi Bar
    ground: '#c98a5e', tray: '#f2a65a', cloud: '#fff7ea', orb: '#ffd96b', hemi: [0xffffff, 0xf2cfa8, 1.75], sun: [0xfff1dc, 1.9],
    build(g) {
      for (const [x, z, h] of [[-4.4, -4, 5.5], [4.4, -4, 5.5], [-7, -9, 8], [7, -9, 8]]) { pole(g, x, z, h); lantern(g, x, h + 0.3, z, 1.1); }
      add(g, roundCyl(0.5, 0.7, 0.12), clay('#7fc6b8'), -3.5, -0.3, 1.3);
      add(g, roundCyl(0.4, 0.05, 0.02), clay('#b7d98a'), -3.5, 0.33, 1.3);
      add(g, roundCyl(0.62, 0.2, 0.08), clay('#fff5e6'), 3.6, -0.3, 1.5);
      add(g, roundCyl(0.5, 0.04, 0.02), clay('#4a2a1c', { roughness: 0.2 }), 3.6, -0.13, 1.5);
      wasabi(g, 3.3, 0.2);
      add(g, sphere, clay('#ffb3c4'), -3.2, -0.16, 0.1, 0.4, 0.16, 0.34);
      add(g, new RoundedBoxGeometry(22, 3.4, 0.5, 2, 0.2), clay('#b07048'), 0, 1.4, -12);
      add(g, new RoundedBoxGeometry(22, 0.5, 1.2, 2, 0.2), clay('#8f5a3a'), 0, 3.3, -11.8);
    },
    floaters(g) { return [0, 1, 2].map((i) => { const f = new THREE.Group(); lantern(f, 0, 0, 0, 0.7, '#ffb45e'); f.userData = { x: i % 2 ? 4.6 : -4.8, z: -6 - i * 2, speed: 0.5 + i * 0.15, phase: i * 9 }; g.add(f); return f; }); },
  },
  { // Bamboo Garden
    ground: '#a9d58a', tray: '#e9c58a', cloud: '#ffffff', orb: '#fff3a8', hemi: [0xffffff, 0xcfeab0, 1.75], sun: [0xfffbe6, 1.9],
    build(g) {
      const greens = ['#8fcf6e', '#7cc060', '#a6dc82'];
      [[-3.8, -3, 30], [3.9, -3.5, 26], [-5.4, -6, 38], [5.6, -6, 34], [-7.5, -9, 44], [7.4, -9, 40], [-4.6, -10, 48], [4.4, -11, 46], [-2.6, -12, 52], [2.4, -13, 50]].forEach(([x, z, h], i) => {
        add(g, roundCyl(0.26, 1, 0.05), clay(greens[i % 3]), x, -0.3, z, 1, h, 1);
        for (let y = 1.6; y < h; y += 1.9) {
          add(g, roundCyl(0.31, 0.12, 0.05), clay('#6aa850'), x, y, z);
          if ((Math.round(y * 10) + i) % 3 === 0) add(g, sphere, clay('#b9e58f'), x + (i % 2 ? 0.55 : -0.55), y + 0.2, z, 0.5, 0.1, 0.2).rotation.z = i % 2 ? 0.5 : -0.5;
        }
      });
      for (const [x, z, s] of [[-3.4, 1.2, 0.55], [3.5, 0.8, 0.7], [4.3, 1.6, 0.4], [-4.6, -1, 0.9]]) add(g, sphere, clay('#b8b4ac'), x, -0.3, z, s, s * 0.7, s * 0.85);
      for (const [x, z] of [[-2.9, 2.2], [2.8, 2.4], [5.2, -1]]) add(g, sphere, clay('#7cc060'), x, -0.3, z, 0.5, 0.35, 0.5);
    },
  },
  { // Sakura Park
    ground: '#bfe3a0', tray: '#f5b8c6', cloud: '#fff0f5', orb: '#fff1b8', hemi: [0xffffff, 0xffd6e2, 1.8], sun: [0xfff3ea, 1.85],
    build(g) {
      tree(g, -4.6, -3.5, 3.6, '#ffb7cf', '#ff9fc0');
      tree(g, 4.8, -4, 4.2, '#ffc4d8', '#ffa9c6');
      tree(g, -7.2, -9, 5.4, '#ffa9c6', '#ffc4d8');
      tree(g, 7.4, -9.5, 5, '#ffb7cf', '#ff9fc0');
      const red = clay('#ef5d5d');
      for (const x of [-3.2, 3.2]) add(g, roundCyl(0.32, 1, 0.08), red, x, -0.3, -12, 1, 7.4, 1);
      add(g, new RoundedBoxGeometry(9, 0.6, 0.8, 2, 0.2), red, 0, 7.2, -12);
      add(g, new RoundedBoxGeometry(7.4, 0.4, 0.6, 2, 0.15), red, 0, 5.9, -12);
      for (const [x, z] of [[-3.3, 1.4], [3.4, 1.1], [-4.4, 0.2], [4.6, -0.6]]) add(g, sphere, clay('#ffb7cf'), x, -0.3, z, 0.55, 0.4, 0.55);
    },
  },
  { // Night Market
    ground: '#5d4a8a', tray: '#f2a65a', cloud: '#b9a8e8', orb: '#fff6d8', night: true, hemi: [0xd9dcff, 0x6a5a9a, 1.7], sun: [0xe6e4ff, 1.7],
    build(g) {
      const awn = ['#ff7a8a', '#ffd257', '#6ed3c4', '#ff9f5a'];
      [[-5.2, -5, 0], [5.2, -5.5, 1], [-8, -10, 2], [8, -10.5, 3]].forEach(([x, z, i]) => {
        add(g, new RoundedBoxGeometry(3, 1.6, 1.6, 2, 0.15), clay('#8a6a5a'), x, 0.5, z);
        add(g, new RoundedBoxGeometry(3.5, 0.5, 2.1, 2, 0.2), clay(awn[i]), x, 3.4, z);
        for (const dx of [-1.4, 1.4]) add(g, roundCyl(0.08, 1, 0.03), clay('#fff5e6'), x + dx, 1.3, z + 0.7, 1, 2, 1);
        lantern(g, x, 2.5, z + 1.1, 0.55, i % 2 ? '#ffb45e' : '#ff6f6a');
      });
      const bulbs = ['#ffd257', '#ff7ad9', '#6ef3ff', '#9dff8a'];
      for (const [zz, yy] of [[-4, 6.2], [-8, 9]]) {
        pole(g, -6.6, zz, yy + 0.5, '#4a3f6a'); pole(g, 6.6, zz, yy + 0.5, '#4a3f6a');
        for (let i = 0; i <= 14; i++) { const t = i / 14; add(g, sphere, glow(bulbs[i % 4]), -6.6 + t * 13.2, yy - Math.sin(t * Math.PI) * 1.3, zz, 0.17); }
      }
    },
    floaters(g) { return [0, 1, 2, 3].map((i) => { const f = new THREE.Group(); lantern(f, 0, 0, 0, 0.65, i % 2 ? '#ffb45e' : '#ff8f6a'); f.userData = { x: [-4.8, 4.6, -6.5, 6.2][i], z: -5 - i * 2, speed: 0.6 + i * 0.12, phase: i * 7 }; g.add(f); return f; }); },
  },
  { // Neo Tokyo
    ground: '#2a2f6a', tray: '#7a6cf0', cloud: '#5a62c8', orb: '#e8f0ff', night: true, hemi: [0xdfe6ff, 0x4a4aa8, 1.75], sun: [0xe8e8ff, 1.7],
    build(g) {
      const tex = windowTex();
      const mat = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.9 });
      const mats = [mat('#343a86'), mat('#40348a'), mat('#2c4a8e')];
      [[-4.6, -4, 2.2, 16], [4.8, -4.5, 2.4, 24], [-7.4, -8, 3, 40], [7.6, -8, 2.8, 32], [-3.4, -13, 3.2, 56], [3.8, -14, 3.4, 66], [-10, -13, 3, 48], [10.5, -12, 3, 52]].forEach(([x, z, w, h], i) => {
        add(g, box, mats[i % 3], x, h / 2 - 0.3, z, w, h, w);
        add(g, roundCyl(0.06, 1, 0.02), clay('#8088d8'), x, h - 0.3, z, 1, 2.5, 1);
        add(g, sphere, glow('#ff5a7a'), x, h + 2.3, z, 0.16);
      });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.14, 10, 32), glow('#ff7ad9', 1.1));
      ring.position.set(-4.6, 9, -2.8);
      g.add(ring);
      add(g, new RoundedBoxGeometry(2.2, 0.7, 0.2, 2, 0.1), glow('#6ef3ff', 1.1), 4.8, 12, -3.2);
    },
  },
];

export function buildEnv(w) {
  const def = WORLD_ENV[w] || WORLD_ENV[0];
  const group = new THREE.Group();

  const ground = add(group, new THREE.CylinderGeometry(22, 22, 0.6, 56), clay(def.ground), 0, -0.6, 0);
  ground.receiveShadow = true;
  const tray = add(group, new RoundedBoxGeometry(4.7, 0.3, 2.9, 4, 0.14), clay(def.tray), 0, -0.15, 0);
  tray.receiveShadow = true;
  tray.castShadow = true;
  add(group, new RoundedBoxGeometry(4.3, 0.06, 2.5, 2, 0.03), clay('#fff5e6'), 0, -0.028, 0).receiveShadow = true;

  def.build(group);

  // Sky layer: clouds and an orb (sun or moon) that keep the camera company on the way up.
  const clouds = [];
  for (let i = 0; i < 9; i++) {
    const c = new THREE.Group();
    const m = clay(def.cloud, def.night ? { emissive: def.cloud, emissiveIntensity: 0.15 } : undefined);
    [[0, 0, 1], [0.9, -0.1, 0.75], [-0.9, -0.12, 0.7], [0.35, 0.35, 0.7]].forEach(([x, y, r]) => add(c, sphere, m, x, y, 0, r, r * 0.72, r * 0.8));
    const side = i % 2 ? 1 : -1;
    c.userData = { x: side * (3.4 + (i * 1.7) % 4.5), y: i * 4.4 - 18, z: -5 - (i * 2.3) % 9, drift: 0.12 + (i % 3) * 0.06, s: 0.8 + (i % 4) * 0.22 };
    c.scale.setScalar(c.userData.s);
    group.add(c);
    clouds.push(c);
  }
  const orb = add(group, sphere, glow(def.orb, def.night ? 0.8 : 0.5), 5.5, 12, -26, def.night ? 2.2 : 2.8);
  if (def.night) for (const [x, y, r] of [[-0.5, 0.4, 0.22], [0.5, -0.3, 0.3], [0.1, 0.6, 0.14]]) add(orb, sphere, clay('#d8dcee'), x * 0.9, y * 0.9, 0.82, r, r, 0.1);
  const floaters = def.floaters ? def.floaters(group) : [];

  return {
    group,
    hemi: def.hemi,
    sun: def.sun,
    update(time, camX, camY) {
      for (const c of clouds) {
        const u = c.userData;
        let y = u.y;
        while (y < camY - 20) y += 40;
        while (y > camY + 20) y -= 40;
        u.y = y;
        c.position.set(u.x + Math.sin(time * u.drift + u.y) * 0.8 + camX * 0.6, y, u.z);
        c.visible = y > 7;
      }
      for (const f of floaters) {
        const u = f.userData;
        let y = ((time * u.speed + u.phase) % 36) - 18 + camY;
        f.position.set(u.x + Math.sin(time * 0.6 + u.phase) * 0.5 + camX * 0.6, y, u.z);
        f.visible = y > 8;
      }
      orb.position.set(5.5 + camX * 0.9, camY * 0.9 + 11, -26);
    },
  };
}
