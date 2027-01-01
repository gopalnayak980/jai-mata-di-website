// Countryside for the game page: low houses, fields, groves and hills instead of towers.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { grain, treeParts } from './realism.js';

const front = () => {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#f1ebe0'; g.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(90,70,50,${Math.random() * 0.12})`; g.fillRect(Math.random() * 256, Math.random() * 128, 2, 2); }
  g.fillStyle = 'rgba(90,60,40,.28)'; g.fillRect(0, 112, 256, 16);
  [28, 170].forEach((x) => {
    g.fillStyle = '#6b4a30'; g.fillRect(x, 34, 58, 52);
    g.fillStyle = '#2c3a48'; g.fillRect(x + 5, 39, 48, 42);
    g.fillStyle = '#6b4a30'; g.fillRect(x + 27, 39, 4, 42);
    g.fillStyle = '#cfc6b6'; g.fillRect(x - 5, 26, 68, 7);
  });
  g.fillStyle = '#2f6a6e'; g.fillRect(106, 48, 44, 80);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

export function buildVillage(scene, lots, boxes, rnd) {
  const d = new THREE.Object3D(), col = new THREE.Color();
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const instanced = (geo, mat, list, shadow) => {
    const mesh = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((it, i) => {
      d.position.set(it.x, it.y || 0, it.z); d.scale.set(...(it.s || [1, 1, 1])); d.rotation.set(0, it.ry || 0, 0); d.updateMatrix();
      mesh.setMatrixAt(i, d.matrix);
      if (it.c !== undefined) mesh.setColorAt(i, col.setHex(it.c));
    });
    mesh.castShadow = shadow; mesh.receiveShadow = true;
    scene.add(mesh);
  };

  const plaster = [0xf3ead8, 0xe8c9a0, 0xcfe0d4, 0xd8a88f, 0xc9d6ea, 0xf0d98c, 0xffffff];
  const walls = [], slabs = [], tiles = [], tanks = [], fields = [], trees = [];
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  lots.forEach(([x, z]) => {
    const roll = rnd();
    if (roll < 0.4) { // a house
      const w = 6 + rnd() * 3, depth = 5 + rnd() * 3, floors = rnd() < 0.35 ? 2 : 1, c = pick(plaster);
      for (let f = 0; f < floors; f++) walls.push({ x, z, y: 1.6 + f * 3.2, s: [w, 3.2, depth], c });
      const top = floors * 3.2;
      if (rnd() < 0.4) tiles.push({ x, z, y: top + 0.9, s: [w * 0.76, 1.8, depth * 0.76], ry: 0 });
      else {
        slabs.push({ x, z, y: top + 0.12, s: [w + 0.5, 0.24, depth + 0.5] });
        if (rnd() < 0.5) tanks.push({ x: x + w * 0.25, z: z - depth * 0.2, y: top + 0.9 });
      }
      boxes.push([x - w / 2, x + w / 2, z - depth / 2, z + depth / 2]);
      if (rnd() < 0.7) trees.push([x + w / 2 + 1.5, z + (rnd() - 0.5) * 5]);
    } else if (roll < 0.72) { // farm field
      fields.push({ x, z, y: 0.01 + rnd() * 0.02, s: [12.5, 1, 12.5], c: pick([0x7fa64a, 0x5f8f3a, 0xc9b24a, 0x9c7a4e, 0x8fb35a]) });
    } else { // grove
      for (let i = 0; i < 4; i++) trees.push([x + (rnd() - 0.5) * 11, z + (rnd() - 0.5) * 11]);
    }
  });

  const face = new THREE.MeshStandardMaterial({ map: front(), roughness: 0.95 });
  const flat = new THREE.MeshStandardMaterial({ map: grain('#d8d0c2', 1, 1), roughness: 1 });
  instanced(unit, [face, face, flat, flat, face, face], walls, true);
  instanced(unit, new THREE.MeshStandardMaterial({ map: grain('#b9ab97', 2, 2), roughness: 1 }), slabs, true);
  instanced(new THREE.ConeGeometry(1, 1, 4).rotateY(Math.PI / 4).scale(1, 1, 1), new THREE.MeshStandardMaterial({ map: grain('#a64b30', 6, 3, 0.35), roughness: 0.9, flatShading: true }), tiles, true);
  instanced(new THREE.CylinderGeometry(0.7, 0.7, 1.4, 14), new THREE.MeshStandardMaterial({ color: 0x1c1d21, roughness: 0.6 }), tanks, true);

  const furrows = grain('#b9c79a', 3, 1, 0.2, 30);
  const row = furrows.image.getContext('2d');
  row.fillStyle = 'rgba(60,45,20,.28)';
  for (let y = 0; y < 512; y += 32) row.fillRect(0, y, 512, 11);
  instanced(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: furrows, roughness: 1 }), fields, false);

  // verge trees along the side roads
  [-240, -150, -42, 42, 150, 240].forEach((x) => { for (let z = -295; z <= -60; z += 17) trees.push([x + (rnd() < 0.5 ? -7.5 : 7.5), z + rnd() * 5]); });
  const parts = treeParts();
  const spots = trees.map(([x, z]) => { const s = 0.85 + rnd() * 0.7; return { x, z, s: [s, s * (0.85 + rnd() * 0.35), s], ry: rnd() * 6.3 }; });
  instanced(parts.wood, parts.bark, spots, true);
  instanced(parts.crown, parts.leaf, spots.map((p) => ({ ...p, c: pick([0xffffff, 0xd9f0c0, 0xbcd9a0, 0xfff0c0]) })), true);

  // hills on the horizon
  const hill = [0x6f8a66, 0x7d9674, 0x8aa284].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 1 }));
  const dome = new THREE.SphereGeometry(1, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2, r = 450 + rnd() * 60, h = 18 + rnd() * 34;
    const m = new THREE.Mesh(dome, hill[i % 3]);
    m.scale.set(60 + rnd() * 55, h, 45 + rnd() * 30);
    m.rotation.y = -a + Math.PI / 2;
    m.position.set(Math.cos(a) * r, -2, Math.sin(a) * r - 75);
    scene.add(m);
  }
}
