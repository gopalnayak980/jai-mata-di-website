// ==========================================================================
// JAI MATA DI — LUXURY VILLA (G+2), roads, garden, pool. Stage-wise build.
// Footprint x:-10..10, z:-8..4. Gate and main road are on +Z.
// ==========================================================================
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

const FH = 3.4, BASE = 0.5;
const LEVEL = [BASE, BASE + FH, BASE + FH * 2];
const ROOF = BASE + FH * 3;

function tex(draw, rx, ry) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const speckle = (base, n) => (g) => {
  g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < n; i++) {
    g.fillStyle = `rgba(${Math.random() > 0.5 ? '255,255,255' : '0,0,0'},0.09)`;
    g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
};
const tiles = (base, line, n) => (g) => {
  speckle(base, 1500)(g);
  g.strokeStyle = line; g.lineWidth = 2;
  for (let i = 0; i <= n; i++) {
    const p = (i * 256) / n;
    g.beginPath(); g.moveTo(p, 0); g.lineTo(p, 256); g.moveTo(0, p); g.lineTo(256, p); g.stroke();
  }
};

export function buildVilla(root) {
  const house = new THREE.Group();
  house.name = 'procedural_house';
  root.add(house);

  const M = (color, roughness = 0.8, metalness = 0, extra = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  const concrete = M(0xffffff, 0.92, 0, { map: tex(speckle('#9b9d9f', 4000), 2, 2) });
  const wallMat = M(0xbfb6a6, 0.95);
  const white = M(0xf1ede4, 0.75);
  const charcoal = M(0x2b2e33, 0.6, 0.2);
  const stone = M(0xffffff, 0.9, 0, { map: tex(tiles('#8d7b68', '#5d4e40', 5), 1, 2) });
  const wood = M(0xffffff, 0.55, 0, { map: tex((g) => {
    for (let x = 0; x < 256; x += 32) { g.fillStyle = x % 64 ? '#7a4a27' : '#8a5730'; g.fillRect(x, 0, 30, 256); g.fillStyle = '#4a2a14'; g.fillRect(x + 30, 0, 2, 256); }
  }, 1, 1) });
  const marble = M(0xffffff, 0.18, 0.05, { map: tex(tiles('#e6e1d8', '#b9b2a6', 4), 6, 4) });
  const paving = M(0xffffff, 0.9, 0, { map: tex(tiles('#8f8a82', '#5f5b55', 8), 3, 3) });
  const asphalt = M(0xffffff, 0.95, 0, { map: tex(speckle('#33363a', 6000), 30, 2) });
  const grass = M(0xffffff, 1, 0, { map: tex(speckle('#4c7a34', 9000), 14, 12) });
  const glass = M(0x6fa8cc, 0.05, 0.6, { transparent: true, opacity: 0.45 });
  const water = M(0x1a9ac4, 0.05, 0.4, { transparent: true, opacity: 0.85 });
  const metal = M(0x1d2024, 0.35, 0.85);
  const gold = M(0xc9a24a, 0.3, 0.9);
  const leaf = M(0x35702f, 0.95, 0, { flatShading: true });
  const soil = M(0x5a4632, 1);
  const led = M(0xffd9a0, 0.4, 0, { emissive: 0xffb860, emissiveIntensity: 1.6 });
  const fabric = M(0x3d5a73, 0.95);
  const linen = M(0xe9e2d5, 0.95);
  const yellow = M(0xf2b705, 0.6, 0.2);

  const add = (p, geo, mat, x, y, z) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = !mat.transparent;
    m.receiveShadow = true;
    p.add(m);
    return m;
  };
  // box given by centre x, BOTTOM y, centre z
  const box = (p, w, h, d, mat, x, y, z) => add(p, new THREE.BoxGeometry(w, h, d), mat, x, y + h / 2, z);
  const cyl = (p, r, h, mat, x, y, z, seg = 14) => add(p, new THREE.CylinderGeometry(r, r, h, seg), mat, x, y + h / 2, z);
  const solid = (m) => { m.name = 'collision_wall'; return m; };

  const stageGroups = {};
  const names = ['plot', 'excavation', 'foundation', 'columns', 'walls', 'lintel', 'roof', 'electrical',
    'plumbing', 'plaster', 'flooring', 'paint', 'doors', 'railing', 'garden'];
  const S = names.map((n, i) => {
    const g = new THREE.Group();
    g.name = `stage_${n}`;
    g.visible = i === 0;
    house.add(g);
    stageGroups[`${String(i).padStart(2, '0')}_${n}`] = g;
    return g;
  });

  // ---------------- 0: site, roads, surroundings (always visible) ----------------
  const site = S[0];
  box(site, 46, 0.04, 34, soil, 0, -0.04, 1);
  box(site, 120, 0.06, 8, asphalt, 0, -0.02, 24.5);                         // main road
  [20.4, 28.6].forEach((z) => box(site, 120, 0.18, 0.35, white, 0, 0, z));  // kerbs
  for (let x = -57; x <= 57; x += 5) box(site, 2.4, 0.01, 0.16, yellow, x, 0.04, 24.5);
  for (let x = -40; x <= 40; x += 16) {
    cyl(site, 0.09, 5, metal, x, 0, 29.4);
    box(site, 0.12, 0.1, 1.4, metal, x, 5, 28.8);
    box(site, 0.45, 0.1, 0.45, led, x, 4.9, 28.1);
  }
  const tree = (p, x, z, s = 1) => {
    cyl(p, 0.16 * s, 1.9 * s, wood, x, 0, z, 8);
    [[0, 2.5, 0, 1.15], [0.6, 2.2, 0.2, 0.75], [-0.55, 2.15, -0.2, 0.8], [0.05, 3.25, 0, 0.75]].forEach(([dx, dy, dz, r]) =>
      add(p, new THREE.IcosahedronGeometry(r * s, 1), leaf, x + dx * s, dy * s, z + dz * s));
  };
  for (let x = -52; x <= 52; x += 8) tree(site, x + (x % 3), -24 - (x % 5), 1.3);
  [-34, -30, 30, 35].forEach((x, i) => tree(site, x, -8 + i * 6, 1.2));
  const hill = M(0x55735a, 1, 0, { flatShading: true });
  [[-60, -75, 30, 14], [-15, -90, 42, 18], [35, -80, 34, 13], [75, -70, 28, 12]].forEach(([x, z, r, h]) =>
    add(site, new THREE.ConeGeometry(r, h, 9), hill, x, h / 2 - 0.5, z).castShadow = false);
  // plot marking pegs
  const pegs = new THREE.Group();
  [[-11, -9], [11, -9], [11, 5], [-11, 5]].forEach(([x, z]) => cyl(pegs, 0.07, 0.8, white, x, 0, z, 8));
  site.add(pegs);
  // material yard
  const heap = (mat, x, z, r, h) => add(site, new THREE.ConeGeometry(r, h, 18), mat, x, h / 2, z);
  heap(M(0xd4a373, 1, 0, { flatShading: true }), -17, 8, 2.2, 1.6);
  heap(M(0x5b5f66, 1, 0, { flatShading: true }), -17, 13.5, 2.1, 1.4);
  const red = M(0xa93a1c, 0.9);
  for (let y = 0; y < 6; y++) for (let i = 0; i < 7; i++) box(site, 0.55, 0.22, 1.3, red, -19 + i * 0.6, y * 0.23, 2.5);

  // ---------------- 1: excavation / 2: foundation ----------------
  box(S[1], 22, 0.06, 14, M(0x3d2d1f, 1), 0, 0, -2);
  box(S[2], 20.8, BASE - 0.06, 12.8, concrete, 0, 0.06, -2);
  for (let i = 0; i < 3; i++) box(S[2], 6, BASE - i * 0.16, 0.4, paving, 0, 0, 4.6 + i * 0.4);

  // ---------------- 3: columns ----------------
  const colX = [-9.8, -3.5, 3.5, 9.8], colZ = [-7.8, -2, 3.8];
  colX.forEach((x) => colZ.forEach((z) => {
    if (z === -2 && Math.abs(x) > 4) return;
    box(S[3], 0.34, ROOF - BASE, 0.34, concrete, x, BASE, z);
  }));
  [-3, 3].forEach((x) => cyl(S[3], 0.24, FH * 2, concrete, x, BASE, 7.6, 24)); // double-height porch

  // ---------------- walls with openings ----------------
  // axis 'x': wall runs along x at z=at. openings: [from, to, sill, head, type]
  const walls = [];
  LEVEL.forEach((y, f) => {
    const front = f === 0
      ? [[-8.6, -4.8, 0.7, 2.8, 'win'], [-1.3, 1.3, 0, 2.8, 'door'], [4.8, 8.6, 0.7, 2.8, 'win']]
      : [[-8.8, -4.4, 0.1, 2.9, 'win'], [-3, 3, 0.1, 3.0, 'win'], [4.4, 8.8, 0.1, 2.9, 'win']];
    walls.push({ axis: 'x', at: 4, from: -10, to: 10, y, open: front });
    walls.push({ axis: 'x', at: -8, from: -10, to: 10, y, open: [[-8, -5.5, 1, 2.6, 'win'], [-1.2, 1.2, 1, 2.6, 'win'], [5.5, 8, 1, 2.6, 'win']] });
    [-10, 10].forEach((x) => walls.push({ axis: 'z', at: x, from: -8, to: 4, y, open: [[-6, -3.5, 0.9, 2.7, 'win'], [-1.5, 2, 0.9, 2.7, 'win']] }));
    [-3.5, 3.5].forEach((x) => walls.push({ axis: 'z', at: x, from: -8, to: 4, y, inner: true, open: [[-1.2, 0.6, 0, 2.5, 'gap']] }));
  });
  walls.push({ axis: 'x', at: -4, from: -10, to: -3.5, y: BASE, inner: true, open: [[-6.4, -5, 0, 2.5, 'gap']] });

  const segments = (w) => {
    const out = [];
    const h = FH - 0.22;
    let cur = w.from;
    w.open.forEach(([a, b, sill, head]) => {
      if (a > cur) out.push([cur, a, 0, h]);
      if (sill > 0) out.push([a, b, 0, sill]);
      if (head < h) out.push([a, b, head, h]);
      cur = b;
    });
    if (w.to > cur) out.push([cur, w.to, 0, h]);
    return out;
  };
  const place = (p, w, a, b, y0, y1, t, mat) => {
    const len = b - a, mid = (a + b) / 2;
    return w.axis === 'x'
      ? box(p, len, y1 - y0, t, mat, mid, w.y + y0, w.at)
      : box(p, t, y1 - y0, len, mat, w.at, w.y + y0, mid);
  };

  // 4: bricks, revealed floor by floor, row by row
  const brickT = [];
  walls.forEach((w) => segments(w).forEach(([a, b, y0, y1]) => {
    for (let y = y0, row = 0; y < y1 - 0.05; y += 0.17, row++) {
      for (let p = a + (row % 2 ? 0.22 : 0); p < b - 0.1; p += 0.44) {
        const len = Math.min(0.42, b - p);
        brickT.push({ x: w.axis === 'x' ? p + len / 2 : w.at, z: w.axis === 'x' ? w.at : p + len / 2,
          y: w.y + y + 0.075, ry: w.axis === 'x' ? 0 : Math.PI / 2, len });
      }
    }
  }));
  brickT.sort((a, b) => a.y - b.y);
  const bricks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.15, 0.2), M(0xffffff, 0.92), brickT.length);
  const dummy = new THREE.Object3D(), col = new THREE.Color();
  brickT.forEach((b, i) => {
    dummy.position.set(b.x, b.y, b.z);
    dummy.rotation.set(0, b.ry, 0);
    dummy.scale.set(b.len, 1, 1);
    dummy.updateMatrix();
    bricks.setMatrixAt(i, dummy.matrix);
    bricks.setColorAt(i, col.setHSL(0.035, 0.65, 0.3 + Math.random() * 0.1));
  });
  bricks.castShadow = true;
  bricks.frustumCulled = false;
  bricks.count = 0;
  S[4].add(bricks);

  // 5: floor slabs, 6: roof + parapet
  [LEVEL[1], LEVEL[2]].forEach((y) => {
    box(S[5], 20.6, 0.22, 12.6, concrete, 0, y - 0.22, -2);
    box(S[5], 20.6, 0.22, 1.7, concrete, 0, y - 0.22, 5.1);   // balcony
  });
  box(S[6], 21.2, 0.3, 13.6, concrete, 0, ROOF - 0.22, -1.8);
  box(S[6], 7.4, 0.3, 4.4, concrete, 0, LEVEL[2] - 0.34, 6.1); // porch canopy

  // 7: electrical, 8: plumbing
  const orange = M(0xd97706, 0.5), blue = M(0x2563eb, 0.45);
  LEVEL.forEach((y) => {
    for (let x = -8; x <= 8; x += 4) box(S[7], 0.07, 2.4, 0.07, orange, x, y, 3.82);
    box(S[7], 17, 0.07, 0.07, orange, 0, y + 2.9, 3.82);
  });
  [-9.6, 9.6].forEach((x) => cyl(S[8], 0.09, ROOF, blue, x, 0, -8.2));

  // 9: plaster (also walkthrough collision)
  walls.forEach((w) => segments(w).forEach(([a, b, y0, y1]) => {
    const m = place(S[9], w, a, b, y0, y1, w.inner ? 0.24 : 0.3, wallMat);
    if (y0 < 1.6) solid(m);
  }));

  // 10: flooring
  LEVEL.forEach((y) => box(S[10], 19.7, 0.04, 11.7, marble, 0, y, -2));
  box(S[10], 20.6, 0.05, 13.6, paving, 0, ROOF + 0.08, -1.8);
  box(S[10], 6.8, 0.06, 4.2, marble, 0, BASE - 0.06, 6.1);

  // 11: paint accents: cladding, wood panels, LED strips
  const P = S[11];
  [-9.55, 9.55].forEach((x) => box(P, 0.9, ROOF - BASE, 0.12, stone, x, BASE, 4.2));
  [-3.75, 3.75].forEach((x) => box(P, 0.6, ROOF - BASE, 0.14, wood, x, BASE, 4.2));
  box(P, 21.3, 0.34, 0.14, charcoal, 0, ROOF - 0.24, 5.02);
  box(P, 21.1, 0.05, 0.05, led, 0, ROOF - 0.28, 5.08);
  [LEVEL[1], LEVEL[2]].forEach((y) => { box(P, 20.7, 0.26, 0.08, charcoal, 0, y - 0.24, 5.96); box(P, 20.5, 0.04, 0.04, led, 0, y - 0.28, 5.98); });
  box(P, 7.5, 0.34, 0.1, wood, 0, LEVEL[2] - 0.36, 8.33);

  // 12: doors and windows
  walls.filter((w) => !w.inner).forEach((w) => w.open.forEach(([a, b, sill, head, type]) => {
    if (type === 'door') {
      [-0.66, 0.66].forEach((x) => { box(S[12], 1.26, 2.76, 0.1, wood, x, w.y, w.at - 0.05); box(S[12], 0.05, 0.8, 0.06, gold, x * 0.25, w.y + 1, w.at + 0.04); });
      return;
    }
    place(S[12], w, a, b, sill, head, 0.05, glass);
    [sill - 0.04, head - 0.04].forEach((y) => place(S[12], w, a, b, y, y + 0.08, 0.34, charcoal));
    const n = Math.max(2, Math.round((b - a) / 1.2));
    for (let i = 0; i <= n; i++) {
      const p = a + ((b - a) * i) / n;
      place(S[12], w, p - 0.035, p + 0.035, sill, head, 0.12, charcoal);
    }
    if (w.at === 4 && sill < 1) solid(place(S[12], w, a, b, sill, head, 0.02, glass));
  }));

  // 13: glass railings, boundary wall, gate pillars
  const R = S[13];
  const rail = (y, z, x0, x1) => {
    box(R, x1 - x0, 0.95, 0.04, glass, (x0 + x1) / 2, y, z);
    box(R, x1 - x0, 0.07, 0.09, metal, (x0 + x1) / 2, y + 0.98, z);
    for (let x = x0; x <= x1 + 0.01; x += (x1 - x0) / 10) cyl(R, 0.03, 1, metal, x, y, z, 8);
  };
  [LEVEL[1], LEVEL[2]].forEach((y) => rail(y, 5.88, -10.2, 10.2));
  rail(ROOF + 0.08, 4.9, -10.4, 10.4);
  rail(ROOF + 0.08, -8.5, -10.4, 10.4);
  const fence = (w, d, x, z) => { box(R, w, 1.7, d, white, x, 0, z); box(R, w + 0.1, 0.14, d + 0.1, charcoal, x, 1.7, z); };
  fence(44, 0.3, 0, -15);
  [-22, 22].forEach((x) => fence(0.3, 33, x, 1.5));
  [-13.6, 13.6].forEach((x) => fence(16.8, 0.3, x, 18));
  [-5, 5].forEach((x) => {
    box(R, 1, 2.6, 1, stone, x, 0, 18);
    box(R, 0.5, 0.35, 0.5, led, x, 2.6, 18);
  });

  // 14: garden, internal road, pool, fountain, cars, gate, furniture
  const G = S[14];
  [[-13.5, 17], [13.5, 17]].forEach(([x, w]) => box(G, w, 0.03, 32.6, grass, x, 0.01, 1.5));
  box(G, 10, 0.03, 6.8, grass, 0, 0.01, -11.6);
  box(G, 10, 0.05, 15.5, paving, 0, 0.02, 12.7);                                   // internal road
  [-5.15, 5.15].forEach((x) => box(G, 0.3, 0.2, 13, white, x, 0, 11.4));
  [-6, 6].forEach((x) => { for (let z = 8; z <= 16; z += 4) { cyl(G, 0.06, 1.1, metal, x, 0, z, 8); box(G, 0.3, 0.22, 0.3, led, x, 1.1, z); } });
  // pool
  box(G, 8.6, 0.16, 6.4, marble, 15.5, 0, -1);
  box(G, 7.6, 0.12, 5.4, water, 15.5, 0.07, -1);
  [-3, 1].forEach((z) => { box(G, 1.9, 0.14, 0.75, linen, 15.5 + z, 0.3, 4); box(G, 0.6, 0.5, 0.75, linen, 14.7 + z, 0.3, 4); });
  // fountain
  cyl(G, 2, 0.5, stone, 12, 0, 11.5, 32);
  cyl(G, 1.75, 0.05, water, 12, 0.5, 11.5, 32);
  cyl(G, 0.22, 1.4, marble, 12, 0, 11.5);
  cyl(G, 0.75, 0.14, marble, 12, 1.4, 11.5, 24);
  add(G, new THREE.ConeGeometry(0.25, 0.9, 12), water, 12, 2, 11.5);
  [[-20, -12], [-20, 15], [20, -12], [20, 15], [9, 16], [-9, 16], [20, 4], [-13, -12], [13, -12]].forEach(([x, z]) => tree(G, x, z));
  for (let x = 6.5; x <= 20; x += 1.4) [17.2, -13.8].forEach((z) => { add(G, new THREE.IcosahedronGeometry(0.5, 1), leaf, x, 0.4, z); add(G, new THREE.IcosahedronGeometry(0.5, 1), leaf, -x, 0.4, z); });
  // parked cars
  const car = (x, z, color) => {
    const paint = M(color, 0.2, 0.6);
    const c = new THREE.Group();
    c.position.set(x, 0, z);
    box(c, 1.9, 0.6, 4.3, paint, 0, 0.35, 0);
    box(c, 1.75, 0.62, 2.2, glass, 0, 0.95, -0.2);
    box(c, 1.7, 0.1, 1.9, paint, 0, 1.55, -0.25);
    [-0.92, 0.92].forEach((wx) => [-1.35, 1.35].forEach((wz) => {
      cyl(c, 0.38, 0.3, charcoal, wx, 0.23, wz, 20).rotation.z = Math.PI / 2;
      cyl(c, 0.2, 0.32, white, wx, 0.22, wz, 12).rotation.z = Math.PI / 2;
    }));
    [-0.6, 0.6].forEach((wx) => box(c, 0.4, 0.14, 0.05, led, wx, 0.66, 2.16));
    G.add(c);
  };
  car(-9.5, 10.5, 0x8e1515);
  car(-12.5, 10.5, 0xe8e8ea);
  [-12.5, -9.5].forEach((x) => [8, 13.4].forEach((z) => cyl(G, 0.09, 2.6, metal, x + (x < -11 ? -1.4 : 1.4), 0, z)));
  box(G, 6.2, 0.14, 6, charcoal, -11, 2.6, 10.7);
  // open sliding gate + name board
  for (let x = 5.7; x <= 9.9; x += 0.3) box(G, 0.08, 1.9, 0.08, metal, x, 0.15, 17.7);
  [0.4, 1.95].forEach((y) => box(G, 4.4, 0.1, 0.1, gold, 7.8, y, 17.7));
  const nameTex = tex((g) => {
    g.fillStyle = '#1b1d20'; g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#e8c468'; g.textAlign = 'center'; g.font = '900 34px Arial';
    g.fillText('JAI MATA DI', 128, 110); g.fillText('VILLA', 128, 160);
  }, 1, 1);
  add(G, new THREE.PlaneGeometry(0.85, 0.85), M(0xffffff, 0.5, 0, { map: nameTex }), -5, 1.6, 18.52);

  // furniture
  const sofa = (x, y, z) => { solid(box(G, 3, 0.45, 1, fabric, x, y, z)); box(G, 3, 0.55, 0.25, fabric, x, y + 0.45, z + 0.38); [-1.4, 1.4].forEach((d) => box(G, 0.22, 0.65, 1, fabric, x + d, y, z)); };
  const bed = (x, y, z) => {
    solid(box(G, 2.4, 0.45, 2.8, wood, x, y, z)); box(G, 2.3, 0.25, 2.6, linen, x, y + 0.45, z); box(G, 2.5, 1.2, 0.15, fabric, x, y, z - 1.45);
    [-0.55, 0.55].forEach((d) => box(G, 0.8, 0.16, 0.5, white, x + d, y + 0.7, z - 0.95));
    [-1.6, 1.6].forEach((d) => { box(G, 0.55, 0.55, 0.55, wood, x + d, y, z - 1.1); box(G, 0.2, 0.35, 0.2, led, x + d, y + 0.55, z - 1.1); });
  };
  const chandelier = (x, y, z) => { cyl(G, 0.02, 0.7, gold, x, y - 0.7, z, 6); add(G, new THREE.TorusGeometry(0.6, 0.04, 8, 32), gold, x, y - 0.7, z).rotation.x = Math.PI / 2; for (let i = 0; i < 8; i++) add(G, new THREE.SphereGeometry(0.08, 10, 8), led, x + Math.cos(i * 0.785) * 0.6, y - 0.66, z + Math.sin(i * 0.785) * 0.6); };
  const y0 = BASE + 0.04;
  sofa(0, y0, 0.8);
  box(G, 1.4, 0.4, 0.8, marble, 0, y0, -0.8);
  solid(box(G, 3.6, 0.5, 0.45, wood, 0, y0, -3.7));
  box(G, 2.6, 1.5, 0.08, charcoal, 0, y0 + 1, -3.85);
  box(G, 3.8, 0.02, 3, M(0x8a2f22, 1), 0, y0, -0.4);
  chandelier(0, LEVEL[1] - 0.22, -0.2);
  solid(box(G, 0.8, 0.95, 6, white, 9.3, y0, -4)); box(G, 0.85, 0.06, 6.05, charcoal, 9.3, y0 + 0.95, -4);
  box(G, 0.45, 0.8, 6, wood, 9.55, y0 + 1.8, -4);
  solid(box(G, 3.2, 0.1, 1.5, wood, 6.3, y0 + 0.75, -0.5)); cyl(G, 0.12, 0.75, metal, 6.3, y0, -0.5);
  [-1.1, 0, 1.1].forEach((d) => [-1.2, 1.2].forEach((e) => { box(G, 0.55, 0.5, 0.55, fabric, 6.3 + d, y0, -0.5 + e); box(G, 0.55, 0.6, 0.08, fabric, 6.3 + d, y0 + 0.5, -0.5 + e * 1.21); }));
  chandelier(6.3, LEVEL[1] - 0.22, -0.5);
  bed(-7, y0, 0.3);
  box(G, 1.6, 0.6, 0.8, white, -8.5, y0, -7.4); cyl(G, 0.3, 0.45, white, -5, y0, -7.2); box(G, 1.2, 0.85, 0.6, marble, -9.2, y0, -5.2);
  [LEVEL[1] + 0.04, LEVEL[2] + 0.04].forEach((y) => { bed(-7, y, 0.3); bed(7, y, 0.3); sofa(0, y, 0); box(G, 2.6, 2.3, 0.6, wood, 8.2, y, -7.4); });
  // stairs (back centre)
  [0, 1].forEach((f) => { for (let i = 0; i < 16; i++) box(G, 0.34, 0.2, 1.5, marble, -2.8 + i * 0.36, LEVEL[f] + i * (FH / 16), -6.9); });
  // terrace seating + pergola
  sofa(-5, ROOF + 0.13, -4);
  [[2, -7], [8, -7], [2, -2], [8, -2]].forEach(([x, z]) => box(G, 0.14, 2.6, 0.14, wood, x, ROOF + 0.13, z));
  for (let x = 2; x <= 8; x += 0.6) box(G, 0.12, 0.14, 5.4, wood, x, ROOF + 2.73, -4.5);

  // ---------------- construction gear (scaffold, crane, workers) ----------------
  const gear = new THREE.Group();
  house.add(gear);
  for (let x = -10.5; x <= 10.6; x += 3) [4.7, 6.3].forEach((z) => cyl(gear, 0.05, ROOF, metal, x, 0, z, 6));
  [2.2, 5.6, 9].forEach((y) => box(gear, 21, 0.08, 0.9, wood, 0, y, 6.3));
  cyl(gear, 0.3, 17, yellow, -13.5, 0, -6, 4);
  box(gear, 17, 0.35, 0.35, yellow, -7.5, 17, -6);
  box(gear, 1.6, 1, 1, charcoal, -15.3, 16.6, -6);
  cyl(gear, 0.025, 4, metal, -1, 13, -6, 6);
  box(gear, 1.2, 0.5, 0.8, red, -1, 12.5, -6);
  const skin = M(0xb57a50, 0.8), vest = M(0xff7a00, 0.7);
  [[-6, 8], [3, 7.5], [12, 2], [-12, -1]].forEach(([x, z]) => {
    [-0.13, 0.13].forEach((d) => box(gear, 0.18, 0.75, 0.2, charcoal, x + d, 0, z));
    box(gear, 0.52, 0.65, 0.3, vest, x, 0.75, z);
    add(gear, new THREE.SphereGeometry(0.17, 12, 10), skin, x, 1.6, z);
    add(gear, new THREE.SphereGeometry(0.2, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), yellow, x, 1.66, z);
  });

  return {
    house,
    stageGroups,
    setStage(i) {
      gear.visible = i >= 3 && i <= 11;
      pegs.visible = i < 3;
      bricks.visible = i < 9; // hidden once plastered
      wallMat.color.setHex(i >= 11 ? 0xf1ede4 : 0xbfb6a6);
    },
    setBrickProgress(p) { bricks.count = Math.floor(brickT.length * p); }
  };
}
