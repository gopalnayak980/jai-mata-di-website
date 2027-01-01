// The supply yard (material, machines, company board), the JCB and the delivery sites.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { RoundedBoxGeometry } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/geometries/RoundedBoxGeometry.js';
import { grain, makeTree } from './realism.js';

export const YARD = { x0: -110, x1: -50, z0: 32, z1: 80, bayZ: 44, heapZ: 66, pile: { etta: -96, balu: -78, gitti: -60 } };
// name, stop point on the road, house position
export const SITES = [
  ['Chatra road site', 42, -110, 55, -110], ['Hazaribagh road site', 180, -46, 180, -33], ['Chouparan road site', -180, 24.5, -180, 38],
  ['Tilaiya road site', -42, -200, -29, -200], ['Barhi Chowk site', 42, 66, 55, 66], ['Naya colony site', -200, -140, -200, -127],
  ['School building site', 100, -240, 100, -227], ['Market complex site', 200, 24.5, 200, 38]
];

const std = (color, roughness = 0.7, metalness = 0.1, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
const add = (parent, geo, mat, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  parent.add(m);
  return m;
};
const box = (p, w, h, d, mat, x, y, z) => add(p, new THREE.BoxGeometry(w, h, d), mat, x, y, z);
const round = (p, w, h, d, mat, x, y, z, r = 0.15) => add(p, new RoundedBoxGeometry(w, h, d, 3, r), mat, x, y, z);
const cyl = (p, r, len, mat, x, y, z, seg = 16) => add(p, new THREE.CylinderGeometry(r, r, len, seg), mat, x, y, z);
const sign = (p, lines, w, h, x, y, z, ry, bg = '#0d1426') => {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = Math.round((1024 * h) / w);
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = '#e0b45c'; g.lineWidth = 12; g.strokeRect(14, 14, c.width - 28, c.height - 28);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  lines.forEach((t, i) => {
    g.fillStyle = i === 0 ? '#ffffff' : '#e0b45c';
    g.font = `800 ${Math.round((c.height / (lines.length + 1)) * (i === 0 ? 0.95 : 0.6))}px Arial`;
    g.fillText(t, 512, (c.height * (i + 0.75)) / (lines.length + 0.5), 960);
  });
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map }));
  m.position.set(x, y, z);
  m.rotation.y = ry;
  p.add(m);
};
const instances = (p, geo, mat, list) => {
  const mesh = new THREE.InstancedMesh(geo, mat, list.length);
  const d = new THREE.Object3D();
  list.forEach(([x, y, z, ry = 0, rx = 0, s = 1], i) => { d.position.set(x, y, z); d.rotation.set(rx, ry, 0); d.scale.setScalar(s); d.updateMatrix(); mesh.setMatrixAt(i, d.matrix); });
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  p.add(mesh);
  return mesh;
};

// a rough heap: cone with a broken surface
export function heap(mat, radius, height) {
  const g = new THREE.ConeGeometry(radius, height, 48, 14, true);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (y > height / 2 - 0.01) continue;
    const n = 1 + 0.13 * Math.sin(x * 2.3 + z * 1.7) * Math.sin(z * 3.1 - x) + 0.05 * Math.sin((x + y + z) * 9);
    p.setXYZ(i, x * n, y, z * n);
  }
  g.computeVertexNormals();
  g.translate(0, height / 2, 0);
  const m = new THREE.Mesh(g, mat);
  m.castShadow = m.receiveShadow = true;
  return m;
}
export const materialLooks = () => ({
  etta: std(0xffffff, 0.95, 0, { map: grain('#a5432a', 1, 1, 0.22, 25) }),
  balu: std(0xffffff, 1, 0, { map: grain('#c9a267', 3, 2, 0.2, 40) }),
  gitti: std(0xffffff, 0.95, 0, { map: grain('#85888e', 3, 2, 0.3, 40), flatShading: true })
});

// what the truck cannot pass inside the yard: walls (the gate stays open), heaps and machines
const { x0: L, x1: R, z0: N, z1: S } = YARD;
export const YARD_SOLIDS = [
  [L, L + 16, N - 0.3, N + 0.3], [R - 16, R, N - 0.3, N + 0.3], [L, R, S - 0.3, S + 0.3],
  [L - 0.3, L + 0.3, N, S], [R - 0.3, R + 0.3, N, S],
  [-101.6, -90.4, 65.5, 72], [-83.5, -72.5, 64, 75], [-65, -55, 64, 74],
  [-109, -104, 35, 41], [-109, -101, 43, 49], [-64, -54.5, 37, 45], [-59, -55, 50, 54],
  [-66, -53, 73.5, 79], [-109, -100, 73, 79], [-71.5, -66.5, 49.5, 54.5]
];

export function buildYard(scene) {
  const yard = new THREE.Group();
  scene.add(yard);
  const { x0, x1, z0, z1, heapZ, pile } = YARD;
  const mats = materialLooks();
  const concrete = std(0xffffff, 0.95, 0, { map: grain('#a9a49a', 8, 1) });
  const steel = std(0x565c66, 0.45, 0.8), black = std(0x141518, 0.8), yellow = std(0xf0a800, 0.35, 0.35), red = std(0xb3231a, 0.35, 0.35), blue = std(0x1d5c9c, 0.4, 0.35);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), std(0xffffff, 1, 0, { map: grain('#8a7556', 6, 5) }));
  floor.position.set((x0 + x1) / 2, 0.02, (z0 + z1) / 2);
  floor.receiveShadow = true;
  yard.add(floor);

  // compound wall with a wide gate on the road side
  const wall = (w, d, x, z) => { box(yard, w, 2.2, d, concrete, x, 1.1, z); box(yard, w + 0.1, 0.18, d + 0.2, std(0x7a2a1c), x, 2.28, z); };
  wall(x1 - x0, 0.5, (x0 + x1) / 2, z1);
  wall(0.5, z1 - z0, x0, (z0 + z1) / 2);
  wall(0.5, z1 - z0, x1, (z0 + z1) / 2);
  wall(16, 0.5, x0 + 8, z0); wall(16, 0.5, x1 - 8, z0);
  // company board above the gate, readable from both sides
  [x0 + 16, x1 - 16].forEach((x) => box(yard, 0.6, 15, 0.6, steel, x, 7.5, z0));
  [[-0.32, Math.PI], [0.32, 0]].forEach(([o, ry]) => sign(yard, ['JAI MATA DI', 'BUILDING MATERIAL SUPPLIER', 'Rasoiya Dhamna, Barhi  ·  8292624319'], 29, 5.4, (x0 + x1) / 2, 12.6, z0 + o, ry));

  // bricks: neat stacks
  const bricks = [];
  [-4.2, 0, 4.2].forEach((dx) => [0, 3.4].forEach((dz) => {
    const tall = dz ? 9 : 6;
    for (let y = 0; y < tall; y++) for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) {
      const flip = y % 2;
      bricks.push([pile.etta + dx - 1.4 + i * 0.56, 0.14 + y * 0.25, heapZ + dz + (flip ? 0.05 : -0.05) + j * 0.82, (Math.random() - 0.5) * 0.04]);
    }
  }));
  instances(yard, new THREE.BoxGeometry(0.53, 0.23, 0.78), mats.etta, bricks);
  // sand and stone heaps
  const sand = heap(mats.balu, 7, 4.4); sand.position.set(pile.balu, 0, heapZ + 3); yard.add(sand);
  const stone = heap(mats.gitti, 6.5, 4); stone.position.set(pile.gitti, 0, heapZ + 3); yard.add(stone);
  const chips = [];
  for (let i = 0; i < 1400; i++) {
    const a = Math.random() * 6.3, r = Math.sqrt(Math.random()) * 7.4;
    chips.push([pile.gitti + Math.cos(a) * r, Math.max(0.1, 4 * (1 - r / 6.5)) + 0.05, heapZ + 3 + Math.sin(a) * r, a, a * 2, 0.6 + Math.random() * 0.9]);
  }
  instances(yard, new THREE.DodecahedronGeometry(0.16), mats.gitti, chips);
  [['EET', pile.etta], ['BALU', pile.balu], ['GITTI', pile.gitti]].forEach(([t, x]) => {
    cyl(yard, 0.08, 2, steel, x + 7.5, 1, heapZ - 3);
    sign(yard, [t], 3, 1.1, x + 7.5, 2.4, heapZ - 3.1, Math.PI, '#7a1e0a');
  });

  // cement bags and sariya bundles along the west wall
  const bags = [];
  for (let y = 0; y < 5; y++) for (let i = 0; i < 4; i++) for (let j = 0; j < 7; j++) bags.push([x0 + 2 + i * 1.02, 0.2 + y * 0.32, z0 + 4 + j * 0.72, (Math.random() - 0.5) * 0.1]);
  instances(yard, new RoundedBoxGeometry(0.95, 0.3, 0.62, 2, 0.12), std(0xffffff, 0.95, 0, { map: grain('#b7b3a8', 1, 1) }), bags);
  const rods = [];
  for (let b = 0; b < 3; b++) for (let i = 0; i < 26; i++) rods.push([x0 + 5, 0.15 + (i % 4) * 0.1, z0 + 12 + b * 1.6 + (i % 7) * 0.12]);
  instances(yard, new THREE.CylinderGeometry(0.045, 0.045, 8, 6).rotateZ(Math.PI / 2), std(0x6b4030, 0.6, 0.7), rods);

  // tractor with trolley
  const tractor = new THREE.Group();
  const wheel = (p, r, w, x, z) => {
    const g = new THREE.Group(); g.position.set(x, r, z); p.add(g);
    add(g, new THREE.TorusGeometry(r * 0.72, r * 0.28, 12, 28), black);
    add(g, new THREE.CylinderGeometry(r * 0.5, r * 0.5, w, 20).rotateX(Math.PI / 2), std(0xc9ccd1, 0.35, 0.8));
    for (let a = 0; a < 6.28; a += 0.4) box(g, r * 0.16, r * 0.1, w * 1.15, black, Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95, 0).rotation.z = a;
  };
  round(tractor, 2.2, 0.8, 1, red, 1, 1.35, 0, 0.3); round(tractor, 1.4, 0.3, 1.5, red, -0.4, 1.6, 0);
  cyl(tractor, 0.08, 1.3, black, 1.4, 2.3, 0.3); box(tractor, 0.5, 0.6, 0.5, black, -0.6, 2, 0);
  [-0.7, 0.7].forEach((z) => { wheel(tractor, 0.9, 0.45, -0.6, z * 1.3); wheel(tractor, 0.5, 0.25, 1.8, z); });
  round(tractor, 4.2, 0.2, 2.1, blue, -4.4, 1.15, 0, 0.05);
  [-1.02, 1.02].forEach((z) => box(tractor, 4.2, 0.9, 0.1, blue, -4.4, 1.65, z));
  [-6.45, -2.35].forEach((x) => box(tractor, 0.1, 0.9, 2.1, blue, x, 1.65, 0));
  box(tractor, 1.6, 0.12, 0.12, steel, -1.7, 1.05, 0);
  [-1.15, 1.15].forEach((z) => wheel(tractor, 0.6, 0.35, -4.8, z));
  tractor.position.set(x1 - 9, 0, z0 + 9); tractor.rotation.y = 2.6; yard.add(tractor);

  // concrete mixer
  const mixer = new THREE.Group();
  box(mixer, 2.6, 0.2, 1.4, steel, 0, 0.55, 0);
  const drum = add(mixer, new THREE.CylinderGeometry(0.65, 1, 1.8, 24), yellow, 0, 1.6, 0); drum.rotation.z = -0.8;
  [-0.8, 0.8].forEach((z) => wheel(mixer, 0.4, 0.2, -0.7, z));
  box(mixer, 0.15, 1, 0.15, steel, 1, 0.1, 0);
  mixer.position.set(x1 - 7, 0, z0 + 20); yard.add(mixer);

  // stone crusher with conveyor belt
  const crusher = new THREE.Group();
  box(crusher, 3, 2.2, 2.6, yellow, 0, 3, 0);
  add(crusher, new THREE.CylinderGeometry(1.9, 1.1, 1.4, 4), steel, 0, 4.8, 0).rotation.y = Math.PI / 4;
  [-1.3, 1.3].forEach((x) => [-1.1, 1.1].forEach((z) => box(crusher, 0.25, 2, 0.25, steel, x, 1, z)));
  const belt = box(crusher, 8, 0.18, 1.1, black, -4.8, 3.1, 0); belt.rotation.z = -0.38;
  [-1, 1].forEach((s) => { box(crusher, 8, 0.2, 0.1, yellow, -4.8, 3.25, s * 0.6).rotation.z = -0.38; box(crusher, 0.18, 3, 0.18, steel, -6, 1.3, s * 0.5); });
  crusher.position.set(x1 - 6, 0, z1 - 4); crusher.rotation.y = Math.PI; yard.add(crusher);

  // office, water tank, weighbridge
  box(yard, 8, 3.4, 5, std(0xe8dfc8), x0 + 6, 1.7, z1 - 4);
  box(yard, 8.8, 0.2, 5.8, std(0x8d2f22, 0.6, 0.4), x0 + 6, 3.55, z1 - 4);
  box(yard, 1.2, 2.3, 0.1, std(0x5a3418), x0 + 7.5, 1.15, z1 - 6.55);
  box(yard, 2, 1.1, 0.1, std(0x6fa8cc, 0.1, 0.8), x0 + 4.5, 2, z1 - 6.55);
  sign(yard, ['OFFICE'], 3, 0.8, x0 + 6, 3.1, z1 - 6.56, Math.PI);
  cyl(yard, 1.1, 1.8, std(0x17181b, 0.5), x0 + 4, 4.6, z1 - 4, 24);
  box(yard, 9, 0.12, 3.4, steel, (x0 + x1) / 2, 0.08, z0 + 5);
  [x0 - 3, x1 + 3].forEach((x) => [36, 52, 68].forEach((z) => yard.add(makeTree(x, z, 1.2))));
  return { mats };
}

// JCB backhoe loader. Faces +x. pose(lift, curl) moves the front bucket.
export function buildJCB() {
  const jcb = new THREE.Group();
  jcb.name = 'jcb';
  const yellow = std(0xf2b100, 0.32, 0.35), black = std(0x141518, 0.75), steel = std(0x3a3e45, 0.45, 0.8), chrome = std(0xd5d9de, 0.15, 1);
  const glass = std(0x7fa3c0, 0.04, 0.8, { transparent: true, opacity: 0.55 });
  const wheels = [];
  const wheel = (r, w, x, z) => {
    const g = new THREE.Group(); g.position.set(x, r, z); jcb.add(g); wheels.push({ g, r });
    add(g, new THREE.TorusGeometry(r * 0.7, r * 0.3, 14, 30), black).scale.z = w / (r * 0.6);
    add(g, new THREE.CylinderGeometry(r * 0.48, r * 0.48, w * 0.9, 20).rotateX(Math.PI / 2), yellow);
    add(g, new THREE.CylinderGeometry(r * 0.16, r * 0.16, w * 1.1, 12).rotateX(Math.PI / 2), chrome);
    for (let a = 0; a < 6.28; a += 0.36) box(g, r * 0.14, r * 0.12, w * 1.05, black, Math.cos(a) * r * 0.96, Math.sin(a) * r * 0.96, 0).rotation.z = a;
  };
  [-1, 1].forEach((s) => { wheel(1, 0.55, -1.2, s * 1.15); wheel(0.66, 0.42, 1.7, s * 1.05); });
  round(jcb, 4.2, 0.55, 1.5, steel, 0.2, 1.15, 0);
  round(jcb, 1.7, 0.85, 1.3, yellow, 1.45, 1.8, 0, 0.25); // engine cover
  for (let i = 0; i < 5; i++) box(jcb, 0.05, 0.5, 1, black, 2.31, 1.8 - 0.2 + i * 0.1, 0).scale.y = 0.12;
  cyl(jcb, 0.09, 1.2, black, 1.5, 2.8, 0.45);
  [-1, 1].forEach((s) => { round(jcb, 1.9, 0.18, 0.6, yellow, -1.2, 2.12, s * 1.15, 0.08); box(jcb, 0.1, 0.14, 0.3, std(0xfff4d0, 0.3, 0.2, { emissive: 0xffe9a0 }), 2.36, 2.05, s * 0.45); });
  // cab
  round(jcb, 2, 0.6, 1.55, yellow, -0.35, 1.7, 0);
  box(jcb, 1.85, 1.5, 1.45, glass, -0.35, 2.75, 0);
  [-1.3, 0.6].forEach((x) => [-0.74, 0.74].forEach((z) => box(jcb, 0.11, 1.6, 0.11, black, x, 2.75, z)));
  round(jcb, 2.25, 0.2, 1.75, yellow, -0.35, 3.62, 0, 0.09);
  cyl(jcb, 0.1, 0.2, std(0xff8a00, 0.3, 0.2, { emissive: 0xff6a00, emissiveIntensity: 1.2 }), -0.35, 3.82, 0);
  box(jcb, 0.4, 0.7, 0.4, black, -0.6, 2.35, 0);
  [-0.79, 0.79].forEach((z) => sign(jcb, ['JCB 3DX'], 1.4, 0.34, -0.35, 1.72, z, z > 0 ? 0 : Math.PI, '#141518'));
  // rear digger arm, folded
  const limb = (p, len, t, mat, x, y, z, a) => { const m = box(p, len, t, t, mat, x, y, z); m.rotation.z = a; return m; };
  box(jcb, 0.5, 0.9, 1.9, steel, -2.15, 1.25, 0);
  [-1.15, 1.15].forEach((z) => { box(jcb, 0.3, 0.3, 0.9, steel, -2.25, 0.9, z); box(jcb, 0.3, 0.8, 0.25, chrome, -2.3, 0.6, z * 1.3); box(jcb, 0.6, 0.12, 0.6, steel, -2.3, 0.16, z * 1.3); });
  limb(jcb, 2.6, 0.34, yellow, -3, 2.5, 0, 2.0);
  limb(jcb, 2.3, 0.26, yellow, -3.95, 2.6, 0, -1.15);
  limb(jcb, 1.3, 0.1, chrome, -2.8, 2.1, 0, 2.3);
  box(jcb, 0.7, 0.55, 0.9, black, -3.55, 1.4, 0).rotation.z = 0.5;
  // front loader
  const arm = new THREE.Group(); arm.position.set(0.6, 2.2, 0); jcb.add(arm);
  const angle = Math.atan2(-1.7, 3.4), len = Math.hypot(3.4, 1.7);
  [-0.8, 0.8].forEach((z) => { limb(arm, len, 0.24, yellow, 1.7, -0.85, z, angle); limb(arm, len * 0.55, 0.09, chrome, 1.2, -0.25, z * 0.85, angle + 0.18); });
  box(arm, 0.2, 0.2, 1.7, steel, 2.4, -1.2, 0);
  const bucket = new THREE.Group(); bucket.position.set(3.4, -1.7, 0); arm.add(bucket);
  box(bucket, 1.15, 0.1, 2.4, steel, 0.45, -0.4, 0);
  box(bucket, 0.1, 0.95, 2.4, yellow, -0.1, 0.05, 0).rotation.z = 0.15;
  [-1.2, 1.2].forEach((z) => box(bucket, 1, 0.7, 0.09, yellow, 0.4, -0.06, z));
  for (let z = -1; z <= 1; z += 0.4) box(bucket, 0.3, 0.07, 0.1, chrome, 1.12, -0.4, z);
  const soil = new THREE.Group(); bucket.add(soil);
  const pose = (lift, curl) => { arm.rotation.z = lift; bucket.rotation.z = curl - lift; };
  pose(0, 0);
  return { jcb, soil, pose, wheels };
}

// a house under construction with workers, placed at a delivery site
export function buildSite(scene) {
  const concrete = std(0xffffff, 0.95, 0, { map: grain('#a19d94', 1, 1) });
  const brick = std(0xffffff, 0.95, 0, { map: grain('#a5432a', 4, 4, 0.25) });
  const bamboo = std(0xb8904f, 0.8), iron = std(0x6b4030, 0.5, 0.7);
  SITES.forEach(([name, rx, rz, x, z]) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = Math.atan2(rx - x, rz - z); // front faces the road
    box(g, 9.4, 0.4, 7.4, concrete, 0, 0.2, 0);
    [-4.4, 0, 4.4].forEach((px) => [-3.4, 3.4].forEach((pz) => {
      box(g, 0.45, 6, 0.45, concrete, px, 3.2, pz);
      [-0.12, 0.12].forEach((o) => cyl(g, 0.035, 1.3, iron, px + o, 6.8, pz));
    }));
    box(g, 9.6, 0.3, 7.6, concrete, 0, 3.4, 0);
    box(g, 9.2, 3, 0.28, brick, 0, 1.8, -3.4);
    [-4.4, 4.4].forEach((px) => box(g, 0.28, 3, 6.6, brick, px, 1.8, 0));
    [-2.9, 2.9].forEach((px) => box(g, 2.6, 3, 0.28, brick, px, 1.8, 3.4));
    box(g, 4, 1.5, 0.28, brick, -2.4, 4.3, -3.4); box(g, 0.28, 1, 4, brick, -4.4, 4.05, -1.4);
    for (let px = -4.6; px <= 4.6; px += 2.3) cyl(g, 0.07, 6, bamboo, px, 3, 4.3);
    [2, 4.2].forEach((y) => box(g, 9.4, 0.1, 0.55, bamboo, 0, y, 4.15));
    sign(g, ['SITE', name], 4.6, 1.5, 6.6, 2.6, 4.6, 0);
    cyl(g, 0.08, 2, iron, 6.6, 1, 4.55);
    [[-6, 3, 0xe0662a], [5.6, 1, 0x2f7fb8]].forEach(([px, pz, shirt]) => {
      const skin = std(0x9a6a48), cloth = std(shirt, 0.9);
      [-0.14, 0.14].forEach((o) => add(g, new THREE.CapsuleGeometry(0.11, 0.65, 4, 8), std(0x33394a, 0.9), px + o, 0.48, pz));
      add(g, new THREE.CapsuleGeometry(0.27, 0.5, 4, 10), cloth, px, 1.3, pz);
      [-0.38, 0.38].forEach((o) => add(g, new THREE.CapsuleGeometry(0.075, 0.6, 4, 8), skin, px + o, 1.25, pz));
      add(g, new THREE.SphereGeometry(0.19, 16, 12), skin, px, 1.98, pz);
      add(g, new THREE.SphereGeometry(0.22, 16, 8, 0, 6.3, 0, 1.6), std(0xffd21f, 0.4), px, 2.05, pz);
    });
    scene.add(g);
  });
}
