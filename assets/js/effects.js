// Game page only: textures and normal maps, water, wet-road reflection, ambient occlusion,
// dust and smoke, colour grading, and the Low / Medium / High switch.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { EffectComposer } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/postprocessing/ShaderPass.js';
import { Water } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/objects/Water.js';
import { Reflector } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/objects/Reflector.js';
import { makeTree } from './realism.js';

const LEVELS = ['low', 'medium', 'high'];
export const POND = { x: 100, z: 68, r: 17 };

// turn the light and dark of a texture into bumps
function normalFrom(image, strength) {
  const s = 256, c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(image, 0, 0, s, s);
  const src = g.getImageData(0, 0, s, s).data, out = g.createImageData(s, s);
  const h = (x, y) => { const i = (((y + s) % s) * s + ((x + s) % s)) * 4; return (src[i] + src[i + 1] + src[i + 2]) / 765; };
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const nx = (h(x - 1, y) - h(x + 1, y)) * strength, ny = (h(x, y + 1) - h(x, y - 1)) * strength, l = Math.hypot(nx, ny, 1);
    out.data.set([(nx / l) * 127 + 128, (ny / l) * 127 + 128, (1 / l) * 127 + 128, 255], (y * s + x) * 4);
  }
  g.putImageData(out, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export function buildEffects({ renderer, scene, camera, truck, tipper, city, villa, ground, sun, phone }) {
  const loader = new THREE.TextureLoader();
  const photo = (file, repeatX, repeatY, colour = true) => {
    const t = loader.load(`assets/textures/${file}`);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeatX, repeatY);
    t.anisotropy = 8;
    if (colour) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };

  // ---------- textures and normal maps ----------
  const roads = new Set(), done = new Set();
  scene.traverse((o) => {
    [].concat(o.material || []).forEach((m) => {
      if (done.has(m) || !m.isMeshStandardMaterial) return;
      done.add(m);
      const base = m.map?.userData.base;
      if (!base) return;
      if (base === '#a5432a' && m.map.repeat.x === 4) { // house walls on the delivery sites
        m.map = photo('brick.jpg', 3, 2);
        m.bumpMap = photo('brick-bump.jpg', 3, 2, false);
        m.bumpScale = 2;
      } else {
        m.normalMap = normalFrom(m.map.image, base === '#3a3c40' ? 1.5 : 3);
        m.normalMap.repeat.copy(m.map.repeat);
        if (base === '#3a3c40') roads.add(m);
      }
      m.needsUpdate = true;
    });
  });
  ground.material.map = photo('grass.jpg', 150, 150);
  ground.material.normalMap = photo('grass-normal.jpg', 150, 150, false);
  ground.material.color.setRGB(1.25, 1.14, 0.98); // the grass photo is dark: lift it to a drier tone
  ground.material.needsUpdate = true;

  // ---------- water: a village pond and the villa pool ----------
  const ripples = photo('water-normal.jpg', 1, 1, false);
  const waters = [];
  const addWater = (parent, geo, x, y, z, size) => {
    const shiny = new Water(geo, { textureWidth: 512, textureHeight: 512, waterNormals: ripples, sunDirection: sun.position.clone().normalize(), sunColor: 0xffffff, waterColor: 0x0d4a4f, distortionScale: 1.4, fog: true });
    shiny.material.uniforms.size.value = size;
    const simpleNormal = photo('water-normal.jpg', 3, 3, false);
    const simple = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x1c6b74, roughness: 0.08, metalness: 0.55, normalMap: simpleNormal }));
    [shiny, simple].forEach((m) => { m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.userData.noAO = true; parent.add(m); });
    waters.push({ shiny, simple, simpleNormal });
  };
  addWater(scene, new THREE.CircleGeometry(POND.r, 48), POND.x, 0.16, POND.z, 5);
  addWater(villa.stageGroups['14_garden'], new THREE.PlaneGeometry(7.4, 5.2), 15.5, 0.16, -1, 10);
  const bank = new THREE.Mesh(new THREE.TorusGeometry(POND.r + 0.5, 0.9, 8, 64).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x8a7556, roughness: 1 }));
  bank.position.set(POND.x, 0.05, POND.z);
  bank.scale.y = 0.5;
  scene.add(bank);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    scene.add(makeTree(POND.x + Math.cos(a) * (POND.r + 4), POND.z + Math.sin(a) * (POND.r + 4), 0.9 + (i % 3) * 0.2));
  }
  city.boxes.push([POND.x - POND.r, POND.x + POND.r, POND.z - POND.r, POND.z + POND.r]);

  // ---------- wet road reflection while it rains ----------
  const shader = { ...Reflector.ReflectorShader };
  shader.fragmentShader = shader.fragmentShader.replace('gl_FragColor = vec4( blendOverlay( base.rgb, color ), 1.0 );', 'gl_FragColor = vec4( base.rgb * color, 0.34 );');
  const puddle = new Reflector(new THREE.PlaneGeometry(540, 7.6), { textureWidth: 768, textureHeight: 512, color: 0x99a6b8, shader });
  puddle.material.transparent = true;
  puddle.material.depthWrite = false;
  puddle.rotation.x = -Math.PI / 2;
  puddle.position.set(0, 0.045, 24.5);
  puddle.visible = false;
  puddle.userData.noAO = true;
  scene.add(puddle);

  // ---------- dust and smoke ----------
  const puff = document.createElement('canvas');
  puff.width = puff.height = 64;
  const pg = puff.getContext('2d'), grad = pg.createRadialGradient(32, 32, 2, 32, 32, 31);
  grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
  pg.fillStyle = grad; pg.fillRect(0, 0, 64, 64);
  const puffMap = new THREE.CanvasTexture(puff);
  const pool = Array.from({ length: 120 }, () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffMap, transparent: true, depthWrite: false, opacity: 0 }));
    s.visible = false;
    s.userData = { noAO: true, life: 0 };
    scene.add(s);
    return s;
  });
  let next = 0;
  const emit = (pos, colour, size, life, rise) => {
    const s = pool[next = (next + 1) % pool.length];
    s.position.copy(pos).add(new THREE.Vector3((Math.random() - 0.5) * 1.2, Math.random() * 0.3, (Math.random() - 0.5) * 1.2));
    s.material.color.setHex(colour);
    s.userData = { noAO: true, life, max: life, size, rise };
    s.visible = true;
  };
  const last = truck.position.clone(), spot = new THREE.Vector3(), jcbLast = new THREE.Vector3();
  let clockDust = 0, jcb = null;

  // ---------- passes: ambient occlusion and colour grade ----------
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4 }));
  composer.addPass(new RenderPass(scene, camera));
  const ao = new GTAOPass(scene, camera, size.x, size.y);
  ao.updateGtaoMaterial({ radius: 1.4, distanceExponent: 1, thickness: 1.5, scale: 1.2, samples: 12 });
  const hideForAO = ao.overrideVisibility.bind(ao);
  ao.overrideVisibility = () => { // leaf cards, water and glass would leave dark boxes
    hideForAO();
    scene.traverse((o) => { if (o.userData.noAO || o.material?.alphaTest > 0 || o.material?.transparent || o.material?.side === THREE.BackSide) o.visible = false; });
  };
  composer.addPass(ao);
  composer.addPass(new OutputPass());
  const grade = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, warmth: { value: 0.03 }, contrast: { value: 1.07 }, saturation: { value: 1.08 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform float warmth, contrast, saturation; varying vec2 vUv;
      void main(){
        vec3 c = texture2D(tDiffuse, vUv).rgb;
        float l = dot(c, vec3(0.299, 0.587, 0.114));
        c = mix(vec3(l), c, saturation);
        c = (c - 0.5) * contrast + 0.5;
        c += vec3(warmth, warmth * 0.3, -warmth) * smoothstep(0.3, 1.0, l);
        vec2 d = vUv - 0.5;
        c *= 1.0 - 0.28 * smoothstep(0.25, 0.75, dot(d, d) * 1.6);
        gl_FragColor = vec4(c, 1.0);
      }`
  });
  composer.addPass(grade);

  // ---------- quality ----------
  let saved = null;
  try { saved = localStorage.getItem('jmd-quality'); } catch { /* private window */ }
  let level = LEVELS.includes(saved) ? saved : phone ? 'low' : 'high';
  let chosenByPlayer = !!saved, slow = 0, frames = 0;
  const NAMES = { low: 'Low', medium: 'Medium', high: 'High' };
  const button = document.createElement('button');
  button.type = 'button';
  button.title = 'Graphics quality';
  document.querySelector('.jx-dock')?.append(button);
  const apply = () => {
    button.innerHTML = `⚙️ <b>${NAMES[level]}</b>`;
    ao.enabled = level === 'high';
    waters.forEach(({ shiny, simple }) => { shiny.visible = level !== 'low'; simple.visible = level === 'low'; });
    renderer.setPixelRatio(Math.min(devicePixelRatio, level === 'high' ? 1.5 : level === 'medium' ? 1.25 : 1));
    const map = level === 'high' ? 3072 : level === 'medium' ? 2048 : 1024;
    if (sun.shadow.mapSize.x !== map) { sun.shadow.mapSize.setScalar(map); sun.shadow.map?.dispose(); sun.shadow.map = null; }
    resize();
  };
  function resize() {
    const c = renderer.domElement, w = c.clientWidth, h = c.clientHeight;
    renderer.setSize(w, h, false);
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(w, h);
  }
  button.addEventListener('click', () => {
    level = LEVELS[(LEVELS.indexOf(level) + 1) % 3];
    chosenByPlayer = true;
    try { localStorage.setItem('jmd-quality', level); } catch { /* private window */ }
    apply();
    button.blur();
  });
  addEventListener('resize', resize);
  apply();

  return {
    render(dt, t, { wet, night }) {
      // step down by itself on a slow device, unless the player picked a level
      if (!chosenByPlayer && level !== 'low') {
        frames++; slow += dt >= 0.045 ? 1 : 0;
        if (frames > 180) { if (slow > 120) { level = LEVELS[LEVELS.indexOf(level) - 1]; apply(); } frames = slow = 0; }
      }
      waters.forEach(({ shiny, simpleNormal }) => {
        shiny.material.uniforms.time.value = t * 0.5;
        shiny.material.uniforms.sunColor.value.copy(sun.color).multiplyScalar(night > 0.6 ? 0.25 : 1);
        shiny.material.uniforms.waterColor.value.setHex(night > 0.6 ? 0x03151c : 0x0d4a4f);
        simpleNormal.offset.set(t * 0.02, t * 0.013);
      });
      roads.forEach((m) => { m.roughness = wet ? 0.18 : 0.9; m.metalness = wet ? 0.35 : 0.05; });
      puddle.visible = wet && level !== 'low';

      clockDust += dt;
      if (clockDust > 0.07) {
        clockDust = 0;
        const speed = last.distanceTo(truck.position) / 0.07;
        const back = new THREE.Vector3(-4.2, 0.4, 0).applyQuaternion(truck.quaternion).add(truck.position);
        if (speed > 2 && speed < 60 && !wet) emit(back, 0xb59a74, 2.2, 1.4, 0.8);
        if (speed > 0.5 && speed < 60) emit(spot.set(1.2, 2.9, -1.1).applyQuaternion(truck.quaternion).add(truck.position), 0x55585e, 0.7, 1.1, 2);
        if (tipper.rotation.z > 0.2) emit(spot.set(-6.4, 0.5, 0).applyQuaternion(truck.quaternion).add(truck.position), 0xc0a57c, 3, 1.8, 1);
        last.copy(truck.position);
        jcb = jcb || scene.getObjectByName('jcb');
        if (jcb) {
          if (jcb.position.distanceTo(jcbLast) > 0.08) emit(spot.set(3.6, 0.3, 0).applyQuaternion(jcb.quaternion).add(jcb.position), 0xbfa47a, 2.4, 1.5, 0.9);
          jcbLast.copy(jcb.position);
        }
      }
      pool.forEach((s) => {
        const u = s.userData;
        if (!s.visible) return;
        u.life -= dt;
        if (u.life <= 0) { s.visible = false; return; }
        const age = 1 - u.life / u.max;
        s.position.y += u.rise * dt;
        s.scale.setScalar(u.size * (0.5 + age));
        s.material.opacity = 0.42 * (1 - age);
      });

      if (level === 'low') renderer.render(scene, camera);
      else { composer.render(dt); }
    }
  };
}
