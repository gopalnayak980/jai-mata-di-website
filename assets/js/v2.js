// Jai Mata Di — new front end, chapter 1. One fixed 3D world; scroll moves the story.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { buildTruck } from './3d-truck.js';
import { buildVilla } from './3d-villa.js';

const canvas = document.getElementById('world');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const phone = () => innerWidth <= 800;

let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true }); }
catch { canvas.remove(); }
if (renderer) start();

function start() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, phone() ? 1.25 : 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  // evening sky
  const scene = new THREE.Scene();
  const sky = document.createElement('canvas');
  sky.width = 2; sky.height = 256;
  const g = sky.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 256);
  [[0, '#070c1c'], [0.3, '#1b2850'], [0.46, '#7a5a78'], [0.56, '#e09a68'], [1, '#2a2433']].forEach(([p, c]) => grad.addColorStop(p, c));
  g.fillStyle = grad; g.fillRect(0, 0, 2, 256);
  const skyTex = new THREE.CanvasTexture(sky);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  scene.background = skyTex;
  scene.fog = new THREE.Fog(0x4a3b55, 70, 190);

  scene.add(new THREE.HemisphereLight(0xaab8e8, 0x55432f, 1.7));
  const sun = new THREE.DirectionalLight(0xffc08a, 3.1);
  sun.position.set(36, 22, 34);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(phone() ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, far: 140 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), new THREE.MeshStandardMaterial({ color: 0x7a6a50, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.09;
  ground.receiveShadow = true;
  scene.add(ground);

  const villa = buildVilla(scene);
  villa.setStage(0); // chapter 1: empty plot, road, material yard

  // signboard
  const sc = document.createElement('canvas');
  sc.width = 1024; sc.height = 384;
  const s = sc.getContext('2d');
  s.fillStyle = '#0d1426'; s.fillRect(0, 0, 1024, 384);
  s.strokeStyle = '#e0b45c'; s.lineWidth = 12; s.strokeRect(20, 20, 984, 344);
  s.textAlign = 'center';
  s.fillStyle = '#fff'; s.font = '900 110px Arial'; s.fillText('JAI MATA DI', 512, 165);
  s.fillStyle = '#e0b45c'; s.font = '700 52px Arial'; s.fillText('BUILDING MATERIAL SUPPLIER', 512, 250);
  s.fillStyle = '#c9cfdf'; s.font = '600 36px Arial'; s.fillText('BARHI · HAZARIBAGH · 8292624319', 512, 320);
  const signTex = new THREE.CanvasTexture(sc);
  signTex.colorSpace = THREE.SRGBColorSpace;
  signTex.anisotropy = 8;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(9, 3.4), new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide }));
  sign.position.set(2, 4.2, 6);
  scene.add(sign);
  [-2, 6].forEach((x) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2.8, 10), new THREE.MeshStandardMaterial({ color: 0x20242c, metalness: 0.8, roughness: 0.4 }));
    post.position.set(x, 1.4, 5.95);
    post.castShadow = true;
    scene.add(post);
  });

  // truck
  const { truck, wheels } = buildTruck(renderer);
  scene.add(truck);
  const beam = new THREE.SpotLight(0xffe4ac, 120, 30, 0.5, 0.6, 1.5);
  beam.position.set(3.7, 1.2, 0);
  beam.target.position.set(12, 0, 0);
  truck.add(beam, beam.target);

  // guiding ribbon: draws itself with scroll and leads from the road into the plot
  const path = new THREE.CatmullRomCurve3([
    [-48, 27], [-24, 27.2], [-6, 27], [4, 24], [1, 18], [0, 11], [-6, 7], [-12.5, 4], [-12.5, -6], [-8, -10], [6, -10], [12.5, -5], [12.5, 5], [4, 8]
  ].map(([x, z]) => new THREE.Vector3(x, 0.14, z)), false, 'catmullrom', 0.35);
  const N = 500, pos = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const p = path.getPointAt(i / N), t = path.getTangentAt(i / N);
    const side = new THREE.Vector3(-t.z, 0, t.x).normalize().multiplyScalar(0.3);
    pos.push(p.x + side.x, p.y, p.z + side.z, p.x - side.x, p.y, p.z - side.z);
    if (i < N) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const ribbonGeo = new THREE.BufferGeometry();
  ribbonGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  ribbonGeo.setIndex(idx);
  const ribbon = new THREE.Mesh(ribbonGeo, new THREE.MeshBasicMaterial({ color: 0xff7a2f, side: THREE.DoubleSide, toneMapped: false }));
  scene.add(ribbon);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffc27a, toneMapped: false }));
  const glow = new THREE.PointLight(0xff7a2f, 40, 12, 2);
  scene.add(tip, glow);

  // camera shots along the chapter
  const v = (x, y, z) => new THREE.Vector3(x, y, z);
  const shots = [
    { at: 0.0, eye: v(30, 24, 62), look: v(-6, 1, 8) },
    { at: 0.45, eye: v(8, 6.5, 44), look: v(-9, 2, 22) },
    { at: 0.75, eye: v(-1, 5, 37), look: v(-10, 2.2, 23) },
    { at: 1.0, eye: v(26, 26, 46), look: v(-4, 1, 6) }
  ];
  const eye = new THREE.Vector3(), look = new THREE.Vector3();
  const ease = (t) => t * t * (3 - 2 * t);
  const clamp = (t) => Math.min(1, Math.max(0, t));

  let target = 0, p = 0, truckX = -58, mx = 0, my = 0;
  const read = () => { target = clamp(scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)); };
  addEventListener('scroll', read, { passive: true });
  addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; });

  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w < h ? 62 : 40;
    // keep the action to the right of the glass panel on wide screens
    if (w > 800) camera.setViewOffset(w, h, -w * 0.16, 0, w, h); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  };
  const camera = new THREE.PerspectiveCamera(40, 1, 0.5, 600);
  addEventListener('resize', () => { resize(); read(); });
  resize(); read();

  // magnetic buttons + 3D tilt panel (mouse only)
  if (matchMedia('(hover: hover)').matches && !still) {
    document.querySelectorAll('.btn').forEach((b) => {
      b.addEventListener('pointermove', (e) => { const r = b.getBoundingClientRect(); b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.2}px,${(e.clientY - r.top - r.height / 2) * 0.35}px)`; });
      b.addEventListener('pointerleave', () => { b.style.transform = ''; });
    });
    const panel = document.getElementById('panel');
    panel.addEventListener('pointermove', (e) => { const r = panel.getBoundingClientRect(); panel.style.transform = `perspective(900px) rotateY(${((e.clientX - r.left) / r.width - 0.5) * 6}deg) rotateX(${(0.5 - (e.clientY - r.top) / r.height) * 4}deg)`; });
    panel.addEventListener('pointerleave', () => { panel.style.transform = ''; });
  }

  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05);
    p = still ? target : p + (target - p) * Math.min(1, dt * 5);
    document.getElementById('progress').style.width = `${p * 100}%`;

    // truck follows the scroll, along the road
    const x = -38 + ease(clamp(p / 0.75)) * 30;
    const moved = x - truckX;
    truckX = x;
    truck.position.set(x, 0, 24.5);
    if (Math.abs(moved) < 3) wheels.forEach((w) => { w.wheel.rotation.z -= moved / 0.6; });

    const drawn = clamp(0.12 + p * 0.88);
    ribbonGeo.setDrawRange(0, Math.floor(drawn * N) * 6);
    path.getPointAt(drawn, tip.position);
    glow.position.copy(tip.position).y = 1.2;

    let i = 0;
    while (i < shots.length - 2 && p > shots[i + 1].at) i++;
    const a = shots[i], b = shots[i + 1], k = ease(clamp((p - a.at) / (b.at - a.at)));
    eye.lerpVectors(a.eye, b.eye, k);
    look.lerpVectors(a.look, b.look, k);
    if (phone()) eye.sub(look).multiplyScalar(1.15).add(look);
    camera.position.set(eye.x + (still ? 0 : mx * 2), eye.y - (still ? 0 : my * 1.5), eye.z);
    camera.lookAt(look);
    renderer.render(scene, camera);
    window.__v2 = true;
  });
}
