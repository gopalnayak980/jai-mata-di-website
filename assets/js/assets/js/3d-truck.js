// ==========================================================================
// JAI MATA DI — detailed tipper truck (faces +X, wheel axles along Z)
// ==========================================================================
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { RoomEnvironment } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/geometries/RoundedBoxGeometry.js';

export function buildTruck(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  const std = (color, roughness, metalness, extra = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, envMap: env, envMapIntensity: 0.7, ...extra });
  const paint = new THREE.MeshPhysicalMaterial({ color: 0xc8821a, roughness: 0.38, metalness: 0.25,
    clearcoat: 1, clearcoatRoughness: 0.12, envMap: env, envMapIntensity: 0.8 });
  const bedPaint = new THREE.MeshPhysicalMaterial({ color: 0x8e2a12, roughness: 0.55, metalness: 0.35,
    clearcoat: 0.4, envMap: env, envMapIntensity: 0.6 });
  const dark = std(0x17191c, 0.6, 0.5);
  const steel = std(0x8b9096, 0.3, 0.9);
  const chrome = std(0xdfe3e8, 0.12, 1);
  const rubber = std(0x0e0e0f, 0.92, 0, { envMapIntensity: 0.15 });
  const glass = std(0x223544, 0.05, 0.9, { envMapIntensity: 1.3 });
  const lamp = std(0xfff4d6, 0.15, 0.2, { emissive: 0xffe9a8, emissiveIntensity: 1.4 });
  const red = std(0x8a0d0d, 0.3, 0.2, { emissive: 0xff1a1a, emissiveIntensity: 0.5 });
  const orange = std(0xff8a00, 0.3, 0.2, { emissive: 0xff7a00, emissiveIntensity: 0.5 });

  const add = (parent, geo, mat, x, y, z) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const box = (parent, w, h, d, mat, x, y, z, r = 0.03) =>
    add(parent, new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), mat, x, y, z);
  const rod = (parent, radius, length, mat, x, y, z, axis = 'y') => {
    const m = add(parent, new THREE.CylinderGeometry(radius, radius, length, 16), mat, x, y, z);
    if (axis === 'x') m.rotation.z = Math.PI / 2;
    if (axis === 'z') m.rotation.x = Math.PI / 2;
    return m;
  };

  const label = (parent, lines, w, h, x, y, z, rotY, bg, fg) => {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = Math.round(1024 * h / w);
    const g = c.getContext('2d');
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); }
    g.fillStyle = fg;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const size = c.height / (lines.length + 0.4);
    g.font = `900 ${size}px Arial, sans-serif`;
    lines.forEach((t, i) => g.fillText(t, c.width / 2, c.height * (i + 0.5) / lines.length, c.width - 30));
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    const m = add(parent, new THREE.PlaneGeometry(w, h),
      new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.5 }), x, y, z);
    m.rotation.y = rotY;
    m.castShadow = false;
    return m;
  };

  const truck = new THREE.Group();
  truck.name = 'tipper_truck';

  // ---- Chassis ----
  [-0.55, 0.55].forEach((z) => box(truck, 6.7, 0.24, 0.16, dark, -0.25, 0.98, z));
  [-3.3, -2.2, -0.6, 0.7, 2.9].forEach((x) => box(truck, 0.14, 0.14, 1.1, dark, x, 0.96, 0));
  [2.2, -1.6, -2.85].forEach((x) => rod(truck, 0.09, 1.8, dark, x, 0.6, 0, 'z'));

  // ---- Cab (side profile, extruded with soft edges) ----
  const s = new THREE.Shape();
  s.moveTo(1.3, 1.2);
  s.lineTo(3.3, 1.2);
  s.quadraticCurveTo(3.42, 1.22, 3.42, 1.4);
  s.lineTo(3.38, 2.08);
  s.lineTo(3.12, 2.92);
  s.quadraticCurveTo(3.06, 3.08, 2.86, 3.1);
  s.lineTo(1.42, 3.12);
  s.quadraticCurveTo(1.3, 3.1, 1.3, 2.96);
  s.closePath();
  const cabGeo = new THREE.ExtrudeGeometry(s, { depth: 2.0, bevelEnabled: true,
    bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 4, curveSegments: 12 });
  cabGeo.translate(0, 0, -1.0);
  add(truck, cabGeo, paint, 0, 0, 0);

  // windshield follows the slope of the cab front
  const ws = box(truck, 0.04, 0.82, 1.86, glass, 3.31, 2.5, 0);
  ws.rotation.z = Math.atan2(0.26, 0.84);
  [-0.55, 0.3].forEach((z) => { const w = rod(truck, 0.012, 0.6, dark, 3.39, 2.32, z); w.rotation.set(0.9, 0, 0.3); });
  box(truck, 0.3, 0.07, 1.95, dark, 3.12, 3.1, 0);
  [-0.6, -0.2, 0.2, 0.6].forEach((z) => box(truck, 0.08, 0.06, 0.12, orange, 2.95, 3.19, z));

  // sides: window, door seams, handle, mirror, step, name
  const win = new THREE.Shape();
  win.moveTo(1.75, 2.12); win.lineTo(3.12, 2.12); win.lineTo(2.94, 2.86); win.lineTo(1.75, 2.88);
  win.closePath();
  const winGeo = new THREE.ShapeGeometry(win);
  [1, -1].forEach((side) => {
    const z = side * 1.085;
    const w = add(truck, winGeo, glass, 0, 0, z);
    if (side < 0) w.material = std(0x223544, 0.05, 0.9, { envMapIntensity: 1.3, side: THREE.BackSide });
    [1.66, 3.16].forEach((x) => box(truck, 0.025, 1.55, 0.012, dark, x, 2.1, z));
    box(truck, 1.5, 0.025, 0.012, dark, 2.41, 1.33, z);
    box(truck, 0.22, 0.05, 0.05, chrome, 1.9, 1.98, side * 1.1);
    rod(truck, 0.022, 0.36, dark, 3.16, 2.36, side * 1.24, 'z');
    box(truck, 0.09, 0.56, 0.2, dark, 3.16, 2.14, side * 1.44);
    box(truck, 0.02, 0.48, 0.14, chrome, 3.11, 2.14, side * 1.44);
    box(truck, 0.62, 0.07, 0.3, steel, 1.55, 0.82, side * 1.02);
    label(truck, ['JAI MATA DI', 'BARHI · HAZARIBAGH'], 1.3, 0.38, 2.4, 1.66, side * 1.09,
      side > 0 ? 0 : Math.PI, null, '#2b0d05');
  });

  // ---- Front face ----
  box(truck, 0.06, 0.52, 1.5, dark, 3.47, 1.56, 0);
  [1.38, 1.5, 1.62, 1.74].forEach((y) => box(truck, 0.04, 0.035, 1.4, chrome, 3.51, y, 0));
  label(truck, ['JAI MATA DI'], 1.5, 0.2, 3.47, 1.95, 0, Math.PI / 2, '#8e2a12', '#ffffff');
  box(truck, 0.3, 0.36, 2.24, dark, 3.46, 1.02, 0, 0.1);
  label(truck, ['JH 02  JMD 2000'], 0.8, 0.18, 3.62, 1.02, 0, Math.PI / 2, '#f2c200', '#111111');
  [1, -1].forEach((side) => {
    box(truck, 0.06, 0.22, 0.34, chrome, 3.6, 1.04, side * 0.76);
    box(truck, 0.05, 0.16, 0.27, lamp, 3.63, 1.04, side * 0.76);
    box(truck, 0.05, 0.12, 0.14, orange, 3.62, 1.04, side * 1.02);
  });

  // ---- Fuel tank, exhaust, hydraulic ram ----
  rod(truck, 0.34, 1.0, chrome, 0.4, 0.86, 0.9, 'x');
  [0.1, 0.7].forEach((x) => { const b = add(truck, new THREE.TorusGeometry(0.345, 0.025, 8, 28), dark, x, 0.86, 0.9); b.rotation.y = Math.PI / 2; });
  box(truck, 0.8, 0.45, 0.45, dark, 0.45, 0.86, -0.88, 0.08);
  rod(truck, 0.09, 2.0, steel, 1.12, 2.1, -0.82);
  rod(truck, 0.11, 0.5, dark, 1.12, 2.9, -0.82);
  rod(truck, 0.11, 0.7, dark, -0.1, 1.18, 0);
  rod(truck, 0.06, 0.5, chrome, -0.1, 1.45, 0);

  // ---- Tipper bed (origin = rear hinge, so rotation.z lifts the front) ----
  const bedGroup = new THREE.Group();
  bedGroup.position.set(-3.7, 1.3, 0);
  truck.add(bedGroup);
  const bed = new THREE.Group();
  bed.position.x = 2.35;
  bedGroup.add(bed);
  box(bed, 4.6, 0.14, 2.14, bedPaint, 0, 0.09, 0);
  [1, -1].forEach((side) => {
    box(bed, 4.6, 1.0, 0.08, bedPaint, 0, 0.66, side * 1.06);
    box(bed, 4.66, 0.12, 0.16, dark, 0, 1.19, side * 1.06);
    for (let x = -1.9; x <= 1.9; x += 0.76) box(bed, 0.09, 0.96, 0.07, bedPaint, x, 0.64, side * 1.12);
    label(bed, ['JAI MATA DI', 'BUILDING MATERIAL SUPPLIER'], 3.2, 0.62, 0, 0.68, side * 1.162,
      side > 0 ? 0 : Math.PI, '#f4ead2', '#7a1e0a');
    for (let x = -2.1; x <= 2.1; x += 0.3) box(bed, 0.15, 0.09, 0.02, x % 0.6 > 0.01 || x % 0.6 < -0.01 ? red : lamp, x, 0.1, side * 1.085);
  });
  box(bed, 0.1, 1.25, 2.2, bedPaint, 2.3, 0.77, 0);
  box(bed, 0.1, 1.0, 2.2, bedPaint, -2.3, 0.66, 0);
  box(bed, 0.55, 0.08, 2.2, bedPaint, 2.55, 1.42, 0);
  label(bed, ['HORN OK PLEASE'], 1.8, 0.34, -2.36, 0.7, 0, -Math.PI / 2, '#f2c200', '#7a1e0a');

  // ---- Rear lamps and bumper ----
  box(truck, 0.14, 0.18, 2.1, dark, -3.62, 0.92, 0);
  [1, -1].forEach((side) => {
    box(truck, 0.05, 0.13, 0.3, red, -3.7, 0.92, side * 0.78);
    box(truck, 0.04, 0.55, 0.42, rubber, -3.5, 0.58, side * 0.94, 0.01);
  });

  // ---- Wheels ----
  const tyreProfile = [[0.34, -0.19], [0.5, -0.21], [0.57, -0.17], [0.6, -0.11], [0.6, 0.11],
    [0.57, 0.17], [0.5, 0.21], [0.34, 0.19]].map(([r, y]) => new THREE.Vector2(r, y));
  const tyreGeo = new THREE.LatheGeometry(tyreProfile, 48);
  tyreGeo.rotateX(Math.PI / 2);
  const treadGeo = new THREE.BoxGeometry(0.05, 0.03, 0.25);

  const wheels = [];
  [2.2, -1.6, -2.85].forEach((x, axle) => {
    [1, -1].forEach((side) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, 0.62, side * 0.98);
      const wheel = new THREE.Group();
      pivot.add(wheel);
      add(wheel, tyreGeo, rubber, 0, 0, 0);
      for (let i = 0; i < 36; i++) {
        const a = (i / 36) * Math.PI * 2;
        add(wheel, treadGeo, rubber, Math.cos(a) * 0.603, Math.sin(a) * 0.603, 0).rotation.z = a + Math.PI / 2;
      }
      rod(wheel, 0.35, 0.3, steel, 0, 0, 0, 'z');
      add(wheel, new THREE.TorusGeometry(0.33, 0.035, 10, 40), chrome, 0, 0, side * 0.17);
      rod(wheel, 0.13, 0.12, dark, 0, 0, side * 0.2, 'z');
      rod(wheel, 0.06, 0.08, chrome, 0, 0, side * 0.28, 'z');
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        rod(wheel, 0.032, 0.05, chrome, Math.cos(a) * 0.21, Math.sin(a) * 0.21, side * 0.18, 'z');
        const hole = a + Math.PI / 8;
        rod(wheel, 0.05, 0.012, dark, Math.cos(hole) * 0.27, Math.sin(hole) * 0.27, side * 0.155, 'z');
      }
      truck.add(pivot);
      wheels.push({ pivot, wheel, steer: axle === 0, baseX: x, baseZ: side * 0.98 });
    });
    // mudguard arch
    [1, -1].forEach((side) => {
      const arch = add(truck, new THREE.TorusGeometry(0.7, 0.05, 6, 24, Math.PI), dark, x, 0.62, side * 0.98);
      arch.scale.z = 4;
    });
  });

  return { truck, bedGroup, wheels };
}