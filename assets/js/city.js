// Background city: towers with lit windows, extra roads, moving traffic.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { vehicleFactory } from './vehicles.js';
import { grain, makeTree, addPoles } from './realism.js';
import { SITES } from './yard.js';
import { buildVillage } from './village.js';

export function buildCity(scene, phone, renderer, village) {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra });

  const windows = (bg, on, off) => {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = bg; g.fillRect(0, 0, 64, 128);
    for (let y = 5; y < 122; y += 10) for (let x = 5; x < 58; x += 11) { g.fillStyle = rnd() > 0.55 ? on : off; g.fillRect(x, y, 7, 6); }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const dayMap = windows('#ffffff', '#5b7590', '#40546c');
  const glowMap = windows('#000000', '#ffc56b', '#000000');
  const walls = mat(0xffffff, { map: dayMap, emissive: 0xffffff, emissiveMap: glowMap, emissiveIntensity: 0.15 });
  const roof = mat(0x3a3f4c);

  // road grid: [centre line], used for drawing, traffic, tower gaps and the minimap
  const eastWest = [24.5, -46, -140, -240, 100];
  const northSouth = [-240, -150, -42, 42, 150, 240];
  // where towers may stand: behind the plot and far to both sides (the front stays open for the camera)
  const lots = [];
  const step = phone ? 22 : 14;
  for (let x = -266; x <= 266; x += step) {
    for (let z = -310; z <= 150; z += step) {
      const behind = z < -28, side = Math.abs(x) > 50;
      if (z <= 16 ? !(behind || side) : Math.abs(x) < 145) continue;
      if (eastWest.some((r) => Math.abs(z - r) < 11) || northSouth.some((r) => Math.abs(x - r) < 10)) continue; // keep roads clear
      if (SITES.some(([, , , hx, hz]) => Math.abs(x - hx) < 13 && Math.abs(z - hz) < 13)) continue;
      lots.push([x + (rnd() - 0.5) * 3, z + (rnd() - 0.5) * 3]);
    }
  }
  const boxes = [];
  const d = new THREE.Object3D(), col = new THREE.Color();
  if (village) buildVillage(scene, lots, boxes, rnd);
  else {
  const towers = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), [walls, walls, roof, roof, walls, walls], lots.length);
  const caps = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), roof, lots.length);
  const tints = [0xd9cfc0, 0xc7d3e0, 0xe2b79c, 0xb9c4b4, 0xe8e4dc, 0x9fb0c8];
  lots.forEach(([x, z], i) => {
    const far = Math.min(1, Math.hypot(x, z) / 180);
    const w = 5 + rnd() * 4, depth = 5 + rnd() * 4, h = 5 + rnd() * 10 + far * 18 * rnd();
    boxes.push([x - w / 2, x + w / 2, z - depth / 2, z + depth / 2]);
    d.position.set(x, h / 2, z); d.scale.set(w, h, depth); d.updateMatrix();
    towers.setMatrixAt(i, d.matrix);
    towers.setColorAt(i, col.setHex(tints[Math.floor(rnd() * tints.length)]));
    d.position.set(x, h + 0.6, z); d.scale.set(w * 0.4, 1.2, depth * 0.4); d.updateMatrix();
    caps.setMatrixAt(i, d.matrix);
  });
  scene.add(towers, caps);
  }

  // roads
  const asphalt = mat(0xffffff, { map: grain('#3a3c40', 60, 2, 0.18, 30) }), line = mat(0xf2c200);
  const strip = (w, depth, x, z, m, y = 0) => {
    const r = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, depth), m);
    r.position.set(x, y - 0.04, z);
    r.receiveShadow = true;
    scene.add(r);
  };
  const asphaltNS = mat(0xffffff, { map: grain('#3a3c40', 2, 60, 0.18, 30) });
  eastWest.forEach((z) => strip(540, 8, 0, z === 24.5 ? 24.49 : z, asphalt, -0.01));
  northSouth.forEach((x) => strip(8, 470, x, -75, asphaltNS, 0.005));
  // dashed centre lines (instanced, there are many)
  const dashes = [];
  eastWest.forEach((z) => { for (let x = -264; x <= 264; x += 6) if (z !== 24.5 || Math.abs(x) > 40) dashes.push([x, z, 2.6, 0.18]); });
  northSouth.forEach((x) => { for (let z = -300; z <= 150; z += 6) if (!eastWest.some((r) => Math.abs(z - r) < 5)) dashes.push([x, z, 0.18, 2.6]); });
  const marks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.05, 1), line, dashes.length);
  dashes.forEach(([x, z, w, depth], i) => { d.position.set(x, 0.02, z); d.scale.set(w, 1, depth); d.updateMatrix(); marks.setMatrixAt(i, d.matrix); });
  scene.add(marks);

  // shops and trees along the far stretches of the main road, so a long drive is never empty
  const shopNames = ['CHAI NASTA', 'HARDWARE', 'KIRANA STORE', 'MOBILE POINT', 'SWEETS', 'CYCLE REPAIR', 'MEDICAL', 'TENT HOUSE'];
  const shopSigns = shopNames.map((t, i) => {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = ['#b3261e', '#14548c', '#1d6b3c', '#8a4b08'][i % 4]; g.fillRect(0, 0, 256, 64);
    g.fillStyle = '#fff'; g.font = 'bold 28px Arial'; g.textAlign = 'center'; g.fillText(t, 128, 42, 244);
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshBasicMaterial({ map });
  });
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const piece = (m, w, h, depth, x, y, z) => { const o = new THREE.Mesh(unit, m); o.scale.set(w, h, depth); o.position.set(x, y, z); scene.add(o); };
  const shopWalls = [0xe8d9b5, 0xc9dbe8, 0xe9c3b0, 0xcfe0c4].map((c) => mat(c));
  const shutter = mat(0x4a4f57);
  let n = 0;
  [1].forEach((side) => { // the other side of the road is the supply yard
    for (let x = 62; x <= 134; x += 9) {
      const px = side * x, h = 3.6 + rnd() * 2.4;
      piece(shopWalls[n % 4], 7, h, 5, px, h / 2, 35);
      piece(roof, 7.6, 0.25, 5.6, px, h + 0.12, 35);
      piece(shutter, 4.6, 2.2, 0.1, px, 1.1, 32.46);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(6, 1), shopSigns[n % shopSigns.length]);
      sign.position.set(px, 2.95, 32.44);
      sign.rotation.y = Math.PI;
      scene.add(sign);
      boxes.push([px - 3.5, px + 3.5, 32.5, 37.5]);
      n++;
      [18.8, 30.4].forEach((z) => scene.add(makeTree(px + side * 4.5, z, 1.1)));
    }
  });

  for (let x = -134; x <= -62; x += 12) scene.add(makeTree(x, 18.6, 1.15));
  const row = (from, to, step, at) => { const out = []; for (let k = from; k <= to; k += step) out.push(at(k)); return out; };
  addPoles(scene, [row(-260, 260, 26, (x) => [x, -52]), row(-260, -60, 25, (x) => [x, 18]), row(60, 260, 25, (x) => [x, 18]),
    ...[-42, 42].map((x) => row(-290, -20, 27, (z) => [x + (x < 0 ? -5.6 : 5.6), z]))]);

  // direction boards, using the places the business delivers to
  const board = (lines, x, z, ry) => {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 192;
    const g = c.getContext('2d');
    g.fillStyle = '#0b6b3a'; g.fillRect(0, 0, 512, 192);
    g.strokeStyle = '#fff'; g.lineWidth = 8; g.strokeRect(10, 10, 492, 172);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = 'bold 54px Arial';
    lines.forEach((t, i) => g.fillText(t, 256, 82 + i * 68, 470));
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    const face = new THREE.MeshBasicMaterial({ map });
    [0, Math.PI].forEach((turn) => { // one face each way, so the text never reads mirrored
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(7, 2.6), face);
      sign.position.set(x + Math.sin(ry + turn) * 0.02, 4.6, z + Math.cos(ry + turn) * 0.02);
      sign.rotation.y = ry + turn;
      scene.add(sign);
    });
    [-3, 3].forEach((o) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 3.4, 8), mat(0x777d86));
      p.position.set(x + Math.cos(ry) * o, 1.7, z - Math.sin(ry) * o);
      scene.add(p);
    });
  };
  board(['RASOIYA DHAMNA', 'BARHI 825405'], 32, 31, -0.25);
  board(['HAZARIBAGH →', 'CHATRA →'], 56, 18.5, -Math.PI / 2);
  board(['← TILAIYA', '← CHOUPARAN'], -56, 30.5, Math.PI / 2);
  board(['JAI MATA DI YARD', '←'], -36, 31, 0.25);

  // traffic
  const make = vehicleFactory(renderer);
  const fleet = [['sedan', 0xc1121f], ['suv', 0xf4f4f2], ['hatch', 0x1463c9], ['auto', 0xf2b705], ['suv', 0x1b1d22], ['bus', 0xd9480f], ['sedan', 0x9aa3ad], ['hatch', 0x1f8a4c]];
  const lanes = [
    { axis: 'x', at: 22.3, dir: 1 }, { axis: 'x', at: 26.7, dir: -1 },
    { axis: 'x', at: -44, dir: -1 }, { axis: 'x', at: -48, dir: 1 },
    { axis: 'z', at: -44, dir: 1 }, { axis: 'z', at: -40, dir: -1 },
    { axis: 'z', at: 40, dir: 1 }, { axis: 'z', at: 44, dir: -1 }
  ];
  eastWest.slice(2).forEach((r) => lanes.push({ axis: 'x', at: r - 2.2, dir: 1 }, { axis: 'x', at: r + 2.2, dir: -1 }));
  [-240, -150, 150, 240].forEach((r) => lanes.push({ axis: 'z', at: r - 2, dir: 1 }, { axis: 'z', at: r + 2, dir: -1 }));
  const cars = [];
  lanes.forEach((l, n) => {
    const count = n < 8 ? (phone ? 2 : 4) : (phone ? 1 : 2);
    const speed = 6 + rnd() * 5;
    for (let i = 0; i < count; i++) {
      const [type, color] = fleet[(n * 3 + i) % fleet.length];
      const mesh = make(type, color);
      mesh.rotation.y = l.axis === 'x' ? (l.dir > 0 ? 0 : Math.PI) : (l.dir > 0 ? -Math.PI / 2 : Math.PI / 2);
      scene.add(mesh);
      cars.push({ mesh, ...l, speed, s: (i / count) * 460 + rnd() * 40 });
    }
  });

  return {
    boxes,
    roads: { eastWest, northSouth },
    cars,
    // blocker: the player's truck; traffic waits behind it
    update(dt, night, blocker) {
      cars.forEach((c) => {
        const p = c.mesh.position;
        let wait = false, aim = 0;
        if (blocker) {
          const ahead = c.axis === 'x' ? (blocker.x - p.x) * c.dir : (blocker.z - p.z) * c.dir;
          const across = c.axis === 'x' ? Math.abs(blocker.z - p.z) : Math.abs(blocker.x - p.x);
          wait = across < 1.5 && ahead > 0 && ahead < 10; // truck is in this lane
          // otherwise pull aside so the two never pass through each other
          const near = Math.abs(ahead) < 9 && across >= 1.5 && across < 3.9;
          const away = Math.sign(c.at - (c.axis === 'x' ? blocker.z : blocker.x));
          aim = near ? away * (3.9 - across) : 0;
        }
        c.off = THREE.MathUtils.lerp(c.off || 0, aim, Math.min(1, dt * 6));
        const move = wait ? 0 : c.speed * dt;
        c.s += move;
        const along = ((c.s % 460) - 230) * c.dir;
        if (c.axis === 'x') p.set(along, 0, c.at + c.off);
        else p.set(c.at + c.off, 0, along - 75);
        c.mesh.userData.wheels.forEach((w) => { w.rotation.z -= move / c.mesh.userData.radius; });
      });
      walls.emissiveIntensity = 0.15 + night * 1.1;
    }
  };
}
