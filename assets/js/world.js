// One 3D world behind the whole page. Each section has its own camera shot.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { buildTruck } from './3d-truck.js';
import { buildVilla } from './3d-villa.js';
import { buildCity } from './city.js';
import { buildExtras } from './extras.js';
import { grain, buildSky } from './realism.js';
import { buildYard, buildSite } from './yard.js';
import { buildLighting } from './lighting.js';
import { buildEffects } from './effects.js';

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (t) => Math.min(1, Math.max(0, t));
const ease = (t) => t * t * (3 - 2 * t);
const v = (x, y, z) => new THREE.Vector3(x, y, z);

// stage: how far the building is built. night: 0 = evening, 1 = night
const SHOTS = [
  { id: 'hero',     eye: v(12, 11, 52),  look: v(-7, 3, 17),  stage: 0,  night: 0 },
  { id: 'products', eye: v(28, 13, 30),  look: v(2, 5, 0),    stage: 4,  night: 0 },
  { id: 'gallery',  eye: v(-30, 14, 36), look: v(0, 5, 0),    stage: 14, night: 0 },
  { id: 'build',    eye: v(30, 19, 48),  look: v(0, 3, 4),    stage: 14, night: 0 },
  { id: 'areas',    eye: v(10, 80, 66),  look: v(0, 0, 4),    stage: 14, night: 0.25 },
  { id: 'why',      eye: v(24, 6, 22),   look: v(6, 4, 0),    stage: 14, night: 0.45 },
  { id: 'order',    eye: v(-20, 9, 30),  look: v(0, 5, 0),    stage: 14, night: 0.85 },
  { id: 'contact',  eye: v(36, 22, 52),  look: v(0, 3, 4),    stage: 14, night: 1 }
];

function start() {
  const canvas = document.createElement('canvas');
  canvas.id = 'world';
  canvas.setAttribute('aria-hidden', 'true');
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true }); } catch { return; } // plain dark page stays
  document.body.prepend(canvas);
  document.documentElement.classList.add('has-world');
  const phone = innerWidth <= 900;
  const game = document.documentElement.dataset.game === '1'; // game.html
  const fogRange = game ? [170, 640] : [140, 420];
  renderer.setPixelRatio(Math.min(devicePixelRatio, phone ? 1 : 1.5));
  renderer.shadowMap.enabled = true;
  if (game) renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  const dusk = new THREE.Color(0x4a5a90), dark = new THREE.Color(0x070b1c);
  scene.background = dusk.clone();
  scene.fog = new THREE.Fog(dusk.clone(), ...fogRange);
  scene.userData.fog = fogRange;
  const hemi = new THREE.HemisphereLight(0xaab8e8, 0x55432f, 1.7);
  const sun = new THREE.DirectionalLight(0xffc08a, 3);
  sun.position.set(36, 24, 34);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(phone ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, far: 140 });
  sun.shadow.normalBias = 0.03;
  scene.add(hemi, sun);
  const lamps = [[0, 3, 7], [-7, 6, 6], [7, 9, 6], [14, 3, 2]].map(([x, y, z]) => {
    const l = new THREE.PointLight(0xffc070, 0, 26, 1.6);
    l.position.set(x, y, z);
    scene.add(l);
    return l;
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), new THREE.MeshStandardMaterial({ map: grain('#7d6a4c', 60, 60, 0.18, 90), roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.09;
  ground.receiveShadow = true;
  scene.add(ground);

  const villa = buildVilla(scene);
  const city = buildCity(scene, phone, renderer, game);
  if (game) ground.material.map = grain('#78804a', 60, 60, 0.22, 120);
  buildYard(scene);
  buildSite(scene);
  const sky = buildSky(scene);
  scene.add(sun.target);
  const groups = Object.values(villa.stageGroups);
  let glassMat = null;
  villa.stageGroups['12_doors'].traverse((o) => { if (o.isMesh && o.material.transparent) glassMat = o.material; });
  let shownStage = -1;
  const setStage = (n, bricks) => {
    if (n !== shownStage) {
      shownStage = n;
      groups.forEach((g, i) => { g.visible = i <= n; });
      villa.setStage(n);
    }
    villa.setBrickProgress(bricks);
  };

  const { truck, wheels, bedGroup } = buildTruck(renderer);
  scene.add(truck);

  const std = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.8 });
  const block = (w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = true; return b; };

  // business signboard on the plot (leaves once the house is finished)
  const sc = document.createElement('canvas');
  sc.width = 1024; sc.height = 384;
  const c = sc.getContext('2d');
  c.fillStyle = '#0d1426'; c.fillRect(0, 0, 1024, 384);
  c.strokeStyle = '#e0b45c'; c.lineWidth = 14; c.strokeRect(20, 20, 984, 344);
  c.textAlign = 'center';
  c.fillStyle = '#fff'; c.font = '900 110px Arial'; c.fillText('JAI MATA DI', 512, 165);
  c.fillStyle = '#e0b45c'; c.font = '700 52px Arial'; c.fillText('BUILDING MATERIAL SUPPLIER', 512, 250);
  c.fillStyle = '#c9cfdf'; c.font = '600 36px Arial'; c.fillText('BARHI · HAZARIBAGH · 8292624319', 512, 320);
  const map = new THREE.CanvasTexture(sc);
  map.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Group();
  const board = new THREE.Mesh(new THREE.PlaneGeometry(11, 4.1), new THREE.MeshBasicMaterial({ map }));
  board.position.y = 5;
  sign.add(board, block(0.25, 3, 0.25, std(0x20242c), -4, 1.5, -0.05), block(0.25, 3, 0.25, std(0x20242c), 4, 1.5, -0.05));
  sign.position.set(-5, 0, 9);
  sign.rotation.y = 0.15;
  scene.add(sign);

  // pallet of bricks lifted by a hoist while you read about materials
  const hoist = new THREE.Group();
  const load = new THREE.Group();
  const brick = std(0xb4441f);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) load.add(block(0.62, 0.26, 1.5, brick, -1.3 + j * 0.65, 0.2 + i * 0.29, 0));
  load.add(block(3.6, 0.12, 1.8, std(0x555a62), 0, 0, 0));
  const steel = std(0xf2b705);
  const cable = block(0.07, 1, 0.07, std(0x20242c), 0, 0, 0);
  hoist.add(block(0.5, 17, 0.5, steel, 5, 8.5, 0), block(6.5, 0.4, 0.4, steel, 2.2, 17, 0), cable, load);
  hoist.position.set(13, 0, 7);
  scene.add(hoist);

  const camera = new THREE.PerspectiveCamera(40, 1, 0.5, 900);
  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w < h ? 60 : 40;
    camera.updateProjectionMatrix();
  };
  addEventListener('resize', resize);
  resize();

  const extras = buildExtras({ scene, camera, truck, wheels, city, canvas, bed: bedGroup.children[0], tipper: bedGroup });
  const day = new THREE.Color(0x9fc8f0), sunset = new THREE.Color(0xe79a6a);
  const lighting = game ? buildLighting(renderer, scene, sky) : null;
  const effects = game ? buildEffects({ renderer, scene, camera, truck, tipper: bedGroup, city, villa, ground, sun, phone }) : null;
  const build = document.getElementById('build');
  const eye = v(0, 0, 0), look = v(0, 0, 0);
  let smooth = null, mx = 0, t = 0;
  addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth - 0.5; });
  const clock = new THREE.Clock();

  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05);
    if (!still) t += dt;
    // the construction section has its own full-screen 3D: rest while it covers the screen
    if (build && !extras.exploring()) { const r = build.getBoundingClientRect(); if (r.top <= 0 && r.bottom >= innerHeight) return; }

    const anchors = SHOTS.map((s) => {
      const el = document.getElementById(s.id);
      return el ? { ...s, y: el.getBoundingClientRect().top + scrollY } : null;
    }).filter(Boolean).sort((a, b) => a.y - b.y);
    // the game page has no sections: rest on a view of the supply yard
    if (!anchors.length) anchors.push(...[0, 1].map((y) => ({ y, eye: v(-52, 20, 2), look: v(-82, 2, 56), stage: 14, night: 0 })));
    anchors[0].y = 0;
    const end = document.documentElement.scrollHeight - innerHeight;
    anchors[anchors.length - 1].y = Math.min(anchors[anchors.length - 1].y, end);
    smooth = smooth === null || still ? scrollY : smooth + (scrollY - smooth) * Math.min(1, dt * 5);

    let i = 0;
    while (i < anchors.length - 2 && smooth > anchors[i + 1].y) i++;
    const a = anchors[i], b = anchors[i + 1];
    const raw = clamp((smooth - a.y) / Math.max(1, b.y - a.y));
    const k = ease(raw);
    eye.lerpVectors(a.eye, b.eye, k);
    look.lerpVectors(a.look, b.look, k);
    if (camera.aspect < 1) eye.sub(look).multiplyScalar(1.35).add(look);

    // building grows between the hero and the gallery
    const gy = anchors.find((s) => s.id === 'gallery')?.y ?? end;
    const g = clamp(smooth / Math.max(1, gy));
    if (g < 0.15) setStage(0, 0);
    else if (g < 0.3) setStage(3, 0);
    else if (g < 0.72) setStage(4, clamp((g - 0.3) / 0.4));
    else if (g < 0.82) setStage(6, 1);
    else setStage(14, 1);

    if (extras.exploring()) {
      setStage(14, 1);
    }
    // truck drives in while the hero scrolls away, then waits on the road
    const py = anchors[1].y || innerHeight;
    const x = -13 + ease(clamp(smooth / py)) * 17;
    if (!extras.driving()) {
      wheels.forEach((w) => { w.wheel.rotation.z -= (x - truck.position.x) / 0.6; });
      truck.position.set(x, 0, 24.5);
      truck.rotation.y = 0;
    }

    hoist.visible = shownStage < 14;
    sign.visible = shownStage === 0 && !extras.exploring() && !game;
    hoist.visible = hoist.visible && !extras.exploring() && !game;
    const y = 1 + ease(clamp((g - 0.25) / 0.5)) * 11;
    load.position.set(Math.sin(t) * 0.15, y, 0);
    cable.scale.y = 17 - y - 1.2;
    cable.position.set(load.position.x, y + 1.2 + cable.scale.y / 2, 0);

    const chosen = extras.time() || (game ? 'day' : null); // null = follow scroll, 'day' or 'night'
    const night = chosen === 'night' ? 1 : chosen === 'day' ? 0 : chosen === 'dusk' ? 0.3 : a.night + (b.night - a.night) * k;
    scene.background.lerpColors(chosen === 'day' ? day : dusk, dark, night);
    if (chosen === 'dusk') scene.background.copy(sunset);
    const wet = extras.rain();
    if (wet) scene.background.multiplyScalar(0.62);
    scene.fog.color.copy(scene.background);
    sky.uniforms.bottom.value.copy(scene.background);
    sky.uniforms.top.value.copy(scene.background).multiplyScalar(0.55);
    sky.uniforms.cloud.value = wet ? 0.85 : 0.45;
    sky.uniforms.light.value = 1 - night * 0.85;
    sky.uniforms.time.value = t;
    sky.sky.position.copy(camera.position);
    // keep sharp shadows wherever the player is looking
    const focus = extras.focus();
    sun.target.position.copy(focus);
    sun.position.set(focus.x + 36, 34, focus.z + 34);
    sun.intensity = (3.6 - night * 3.1) * (wet ? 0.35 : 1);
    hemi.intensity = 2.1 - night * 1.4;
    lamps.forEach((l) => { l.intensity = night * 45; });
    if (lighting) { // the game page is lit by a real sky photograph
      const mood = lighting.update(wet ? 'rain' : chosen === 'night' ? 'night' : chosen === 'dusk' ? 'dusk' : 'day');
      sun.intensity = mood.sun;
      sun.color.setHex(mood.sunColor);
      hemi.intensity = mood.hemi;
      renderer.toneMappingExposure = mood.exposure;
    }
    if (glassMat) { glassMat.emissive.setHex(0xffb34d); glassMat.emissiveIntensity = night * 0.9; glassMat.opacity = 0.45 + night * 0.4; }

    if (!extras.exploring()) {
    const sway = still ? 0 : Math.sin(t * 0.25) * 1.2 + mx * 3;
    camera.position.set(eye.x + sway, eye.y, eye.z);
    camera.lookAt(look);
    // wide screens: push the villa right of the hero text
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const shift = w > 900 ? (i === 0 ? (1 - k) * 0.14 : 0) : 0;
    camera.setViewOffset(w, h, -w * shift, 0, w, h);
    } else camera.clearViewOffset();
    city.update(still && !extras.exploring() ? 0 : dt, night, extras.driving() ? truck.position : null);
    extras.update(dt, t, night);
    if (effects) effects.render(dt, t, { wet, night });
    else renderer.render(scene, camera);
    window.__world = true;
  });
}
start();
