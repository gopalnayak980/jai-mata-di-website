// Shaped, glossy traffic vehicles. Each type+colour is built once, then cloned.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { RoomEnvironment } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/environments/RoomEnvironment.js';
import { mergeGeometries } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/utils/BufferGeometryUtils.js';

export function vehicleFactory(renderer) {
  const pm = new THREE.PMREMGenerator(renderer);
  const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  pm.dispose();
  const std = (color, roughness, metalness, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, envMap: env, envMapIntensity: 0.6, ...extra });
  const glass = std(0x7fa3c0, 0.03, 0.85, { envMapIntensity: 1.7 });
  const tyre = std(0x0d0d0e, 0.9, 0, { envMapIntensity: 0.1 });
  const rim = std(0xe4e8ee, 0.3, 0.7, { envMapIntensity: 1.6 });
  const trim = std(0x15161a, 0.6, 0.3);
  const head = std(0xfff6dc, 0.2, 0.2, { emissive: 0xfff0c0, emissiveIntensity: 1.3 });
  const tail = std(0x9a1010, 0.3, 0.2, { emissive: 0xff2010, emissiveIntensity: 0.9 });

  // side profile (x forward, y up) extruded across the width, with rounded edges
  const slab = (pts, width, bevel = 0.09) => {
    const s = new THREE.Shape();
    s.moveTo(...pts[0]);
    pts.slice(1).forEach((p) => (p.length === 4 ? s.quadraticCurveTo(...p) : s.lineTo(...p)));
    const g = new THREE.ExtrudeGeometry(s, { depth: width - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 10 });
    g.translate(0, 0, -(width - bevel * 2) / 2);
    return g;
  };
  const at = (g, x, y, z) => g.translate(x, y, z);
  const boxG = (w, h, d, x, y, z) => at(new THREE.BoxGeometry(w, h, d).toNonIndexed(), x, y, z);
  const cylZ = (r, len, x, y, z, seg = 20) => at(new THREE.CylinderGeometry(r, r, len, seg).rotateX(Math.PI / 2).toNonIndexed(), x, y, z);

  const SPECS = {
    sedan: { body: [[-2.15, 0.42], [2.1, 0.42], [2.25, 0.5, 2.22, 0.75], [2.15, 0.95, 1.7, 1.0], [0.9, 1.1], [-1.35, 1.13], [-2.15, 1.05], [-2.28, 0.85, -2.15, 0.42]],
      cab: [[-1.45, 1.1], [0.95, 1.08], [0.25, 1.62, -0.15, 1.64], [-0.75, 1.64], [-1.05, 1.6, -1.45, 1.1]], w: 1.8, wheels: [-1.4, 1.42], r: 0.36 },
    suv: { body: [[-2.1, 0.5], [2.1, 0.5], [2.25, 0.62, 2.2, 0.95], [2.12, 1.15, 1.6, 1.2], [0.95, 1.3], [-2.2, 1.32], [-2.24, 0.9, -2.1, 0.5]],
      cab: [[-2.12, 1.3], [1.0, 1.3], [0.5, 1.95, 0.15, 1.98], [-1.85, 1.98], [-2.1, 1.92, -2.12, 1.3]], w: 1.9, wheels: [-1.35, 1.4], r: 0.42 },
    hatch: { body: [[-1.7, 0.42], [1.7, 0.42], [1.88, 0.55, 1.82, 0.82], [1.72, 1.0, 1.25, 1.05], [0.75, 1.12], [-1.75, 1.14], [-1.82, 0.8, -1.7, 0.42]],
      cab: [[-1.7, 1.12], [0.8, 1.1], [0.2, 1.68, -0.1, 1.7], [-1.3, 1.7], [-1.62, 1.62, -1.7, 1.12]], w: 1.7, wheels: [-1.1, 1.14], r: 0.34 },
    bus: { body: [[-4.2, 0.55], [4.1, 0.55], [4.3, 0.7, 4.28, 1.0], [4.2, 1.55], [-4.3, 1.55], [-4.2, 0.55]],
      cab: [[-4.3, 1.5], [4.2, 1.5], [4.05, 2.75, 3.75, 2.82], [-4.1, 2.82], [-4.3, 2.75, -4.3, 1.5]], w: 2.4, wheels: [-2.8, 2.8], r: 0.52 },
    auto: { body: [[-1.25, 0.4], [0.9, 0.4], [1.5, 0.5, 1.45, 0.9], [1.0, 1.05], [-1.35, 1.05], [-1.25, 0.4]],
      cab: [[-1.3, 1.02], [0.95, 1.02], [0.75, 1.75, 0.45, 1.85], [-1.0, 1.88], [-1.32, 1.8, -1.3, 1.02]], w: 1.35, wheels: [-0.8, 1.05], r: 0.3 }
  };

  const cache = new Map();
  const build = (type, color) => {
    const S = SPECS[type];
    const paint = new THREE.MeshPhysicalMaterial({ color, roughness: 0.28, metalness: 0.45, clearcoat: 1, clearcoatRoughness: 0.08, envMap: env, envMapIntensity: 0.85 });
    const parts = new Map();
    const put = (m, g) => { if (!parts.has(m)) parts.set(m, []); parts.get(m).push(g); };
    const hw = S.w / 2;
    // real cars narrow towards the roof and towards nose and tail
    const half = Math.max(...S.body.map((p) => Math.abs(p[p.length - 2])));
    const beltY = S.cab[0][1], roofY = Math.max(...S.cab.map((p) => p[p.length - 1]));
    const lean = type === 'bus' ? 0.04 : 0.2;
    const narrow = (y) => 1 - lean * THREE.MathUtils.clamp((y - beltY) / (roofY - beltY), 0, 1);
    const shape = (g) => {
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * narrow(p.getY(i)) * (1 - (type === 'bus' ? 0.04 : 0.14) * Math.pow(Math.min(1, Math.abs(p.getX(i)) / half), 4)));
      g.computeVertexNormals();
      return g;
    };
    put(paint, shape(slab(S.body, S.w, 0.16)));
    put(glass, shape(slab(S.cab, S.w - 0.16, 0.08)));
    // roof skin and window pillars over the glass
    const top = Math.max(...S.cab.map((p) => p[p.length - 1]));
    const xs = S.cab.filter((p) => p[p.length - 1] > top - 0.12).map((p) => p[p.length - 2]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs);
    put(paint, boxG(x1 - x0 + 0.1, 0.1, (S.w - 0.12) * (1 - lean), (x0 + x1) / 2, top + 0.02, 0));
    const base = S.cab[0][1];
    const pillars = type === 'bus' ? [-2.9, -1.5, -0.1, 1.3, 2.7] : [(x0 + x1) / 2 - 0.15];
    pillars.forEach((x) => [-1, 1].forEach((s) => put(paint, boxG(0.11, top - base, 0.06, 0, 0, 0).rotateX(-s * Math.atan((lean * (hw - 0.06)) / (top - base))).translate(x, (top + base) / 2, s * (hw - 0.07) * (1 - lean / 2)))));
    const front = Math.max(...S.body.map((p) => p[p.length - 2])), back = Math.min(...S.body.map((p) => p[p.length - 2]));
    [-1, 1].forEach((s) => {
      put(head, boxG(0.08, 0.14, 0.38, front + 0.06, 0.78, s * (hw - 0.35)));
      put(tail, boxG(0.08, 0.16, 0.36, back - 0.06, 0.86, s * (hw - 0.3)));
      if (type !== 'bus') put(paint, boxG(0.12, 0.14, 0.24, x1 + 0.45, base + 0.12, s * (hw + 0.1)));
      S.wheels.forEach((x) => put(trim, cylZ(S.r + 0.1, 0.08, x, S.r + 0.04, s * (hw - 0.02))));
    });
    put(trim, boxG(0.1, 0.2, S.w - 0.5, front + 0.05, 0.56, 0));
    put(trim, boxG(0.12, 0.2, S.w - 0.3, back - 0.04, 0.54, 0));
    // grille, number plates and door lines
    put(trim, boxG(0.06, 0.2, S.w * 0.36, front + 0.08, 0.76, 0));
    put(rim, boxG(0.03, 0.14, 0.46, front + 0.12, 0.56, 0));
    put(rim, boxG(0.03, 0.14, 0.46, back - 0.11, 0.66, 0));
    if (type !== 'bus' && type !== 'auto') {
      [-1, 1].forEach((s) => {
        [-0.75, 0.55].forEach((x) => put(trim, boxG(0.025, base - 0.55, 0.02, x, (base + 0.55) / 2, s * (hw + 0.002))));
        [-0.5, 0.75].forEach((x) => put(rim, boxG(0.22, 0.05, 0.03, x, base - 0.14, s * (hw + 0.005))));
      });
    }

    const car = new THREE.Group();
    parts.forEach((list, m) => {
      const mesh = new THREE.Mesh(mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g))), m);
      mesh.castShadow = m === paint;
      car.add(mesh);
    });
    // wheels
    const rubberG = cylZ(S.r, 0.28, 0, 0, 0, 24);
    const rimParts = [];
    [-1, 1].forEach((s) => {
      rimParts.push(cylZ(S.r * 0.62, 0.03, 0, 0, s * 0.145), cylZ(S.r * 0.16, 0.08, 0, 0, s * 0.17, 10));
    });
    const rimG = mergeGeometries(rimParts);
    const spokes = mergeGeometries([0, 1, 2, 3, 4].flatMap((i) => [-1, 1].map((s) => boxG(S.r * 0.14, S.r * 0.5, 0.02, 0, 0, 0).translate(0, S.r * 0.32, 0).rotateZ((i * Math.PI * 2) / 5).translate(0, 0, s * 0.165))));
    const wheelSet = type === 'auto' ? [[S.wheels[0], -1], [S.wheels[0], 1], [S.wheels[1], 0]] : S.wheels.flatMap((x) => [[x, -1], [x, 1]]);
    wheelSet.forEach(([x, s]) => {
      const w = new THREE.Group();
      w.name = 'wheel';
      w.position.set(x, S.r, s * (hw - 0.08));
      w.add(new THREE.Mesh(rubberG, tyre), new THREE.Mesh(rimG, rim), new THREE.Mesh(spokes, trim));
      car.add(w);
    });
    car.userData.radius = S.r;
    return car;
  };

  return (type, color) => {
    const key = type + color;
    if (!cache.has(key)) cache.set(key, build(type, color));
    const car = cache.get(key).clone();
    car.userData.wheels = car.children.filter((c) => c.name === 'wheel');
    return car;
  };
}
