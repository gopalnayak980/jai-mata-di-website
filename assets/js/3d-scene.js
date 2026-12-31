// ==========================================================================
// JAI MATA DI — 3D SCENE CORE (Phase D)
// Adds: EffectComposer (bloom + DOF), FPS probe + auto-downgrade, budget log.
// ==========================================================================
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { RGBELoader } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/RGBELoader.js';
import { EffectComposer } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/postprocessing/BokehPass.js';
import { detectQualityTier } from './3d-utils.js';

export const TIER_SETTINGS = {
  high:   { dpr: 2,   shadowMap: 2048, shadowType: THREE.PCFSoftShadowMap, antialias: true,  bloom: true,  dof: false },
  medium: { dpr: 1.5, shadowMap: 1024, shadowType: THREE.PCFShadowMap,     antialias: true,  bloom: false, dof: false },
  low:    { dpr: 1,   shadowMap: 512,  shadowType: THREE.BasicShadowMap,   antialias: false, bloom: false, dof: false }
};

const ENV_PRESETS = {
  day: {
    hdri: 'assets/3d/hdri/jharkhand_day_1k.hdr',
    exposure: 1.05,
    sun: { color: 0xfff1d6, intensity: 2.4, pos: [28, 38, 30] },
    hemi: { sky: 0xdfe7ef, ground: 0x2a1f14, intensity: 0.65 },
    rim: { color: 0xbcd4ff, intensity: 0.7, pos: [-10, 8, -12] },
    fog: { color: 0xaecbe6, density: 0.004 },
    interiorOn: false
  },
  evening: {
    hdri: 'assets/3d/hdri/jharkhand_evening_1k.hdr',
    exposure: 0.95,
    sun: { color: 0xffb070, intensity: 1.4, pos: [40, 16, 18] },
    hemi: { sky: 0xffb27a, ground: 0x1b130c, intensity: 0.35 },
    rim: { color: 0x7f9cff, intensity: 0.6, pos: [-12, 10, -14] },
    fog: { color: 0xd9906a, density: 0.005 },
    interiorOn: true
  },
  night: {
    hdri: 'assets/3d/hdri/jharkhand_night_1k.hdr',
    exposure: 0.75,
    sun: { color: 0x6e86ff, intensity: 0.35, pos: [-24, 36, 20] },
    hemi: { sky: 0x1f2a44, ground: 0x0a0a12, intensity: 0.25 },
    rim: { color: 0x4a5f9c, intensity: 0.5, pos: [10, 8, 12] },
    fog: { color: 0x0a0f24, density: 0.006 },
    interiorOn: true
  }
};

export function createSceneCore(canvas, opts = {}) {
  const tier = opts.tier || detectQualityTier();
  const settings = TIER_SETTINGS[tier];

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: settings.antialias,
    alpha: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: false
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, settings.dpr));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = settings.shadowType;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x0f1113, 1);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x1a1c1f, 0.018);

  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 400);
  // portrait phones need to stand further back to see the whole property
  const fit = Math.max(1, 1.25 / Math.max(0.4, canvas.clientWidth / Math.max(1, canvas.clientHeight)));
  camera.position.set(30 * fit, 19 * fit, 48 * fit);
  camera.lookAt(0, 3, 4);

  const hemi = new THREE.HemisphereLight(0xdfe7ef, 0x2a1f14, 0.65);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff1d6, 2.4);
  sun.position.set(14, 18, 9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(settings.shadowMap, settings.shadowMap);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 160;
  sun.shadow.camera.left = -40;
  sun.shadow.camera.right = 40;
  sun.shadow.camera.top = 40;
  sun.shadow.camera.bottom = -40;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);

  const rim = new THREE.DirectionalLight(0xbcd4ff, 0.7);
  rim.position.set(-10, 8, -12);
  scene.add(rim);

  const interiorLights = new THREE.Group();
  interiorLights.name = 'interior_lights';
  interiorLights.visible = false;
  scene.add(interiorLights);

  // ---------- Post-processing composer ----------
  let composer = null;
  let renderPass = null;
  let bloomPass = null;
  let bokehPass = null;

  function setupComposer() {
    if (!settings.bloom && !settings.dof) return; // low/medium: direct render
    composer = new EffectComposer(renderer);
    renderPass = new RenderPass(scene, camera);
    composer.addPass(renderPass);

    if (settings.bloom) {
      // Subtle bloom — only bright highlights (emissive lamps, sun reflection)
      bloomPass = new UnrealBloomPass(
        new THREE.Vector2(window.innerWidth, window.innerHeight),
        0.35,  // strength
        0.7,   // radius
        0.85   // threshold
      );
      composer.addPass(bloomPass);
    }

    if (settings.dof) {
      bokehPass = new BokehPass(scene, camera, {
        focus: 15.0,
        aperture: 0.00015,
        maxblur: 0.006
      });
      composer.addPass(bokehPass);
    }
  }
  setupComposer();

  let width = 1, height = 1;
  function resize() {
    const rect = canvas.getBoundingClientRect();
    width = Math.max(1, Math.floor(rect.width));
    height = Math.max(1, Math.floor(rect.height));
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, settings.dpr));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    if (composer) composer.setSize(width, height);
  }
  resize();
  window.addEventListener('resize', resize, { passive: true });

  // ---------- Pause/resume ----------
  let running = false;
  let rafId = 0;
  const clock = new THREE.Clock();
  const updateHooks = [];
  function onUpdate(fn) { updateHooks.push(fn); }

  // ---------- FPS probe / auto-downgrade ----------
  const fpsProbe = {
    frames: 0,
    elapsed: 0,
    samples: [],
    window: 3.0,        // seconds per measurement window
    threshold: 30,      // below this → try downgrade
    downgraded: false
  };

  function tickFps(dt) {
    if (fpsProbe.downgraded) return;
    fpsProbe.frames++;
    fpsProbe.elapsed += dt;
    if (fpsProbe.elapsed >= fpsProbe.window) {
      const fps = fpsProbe.frames / fpsProbe.elapsed;
      fpsProbe.samples.push(fps);
      fpsProbe.frames = 0;
      fpsProbe.elapsed = 0;

      // Only downgrade once, after 2 consecutive low windows
      if (fpsProbe.samples.length >= 2) {
        const last2 = fpsProbe.samples.slice(-2);
        if (last2.every(f => f < fpsProbe.threshold)) {
          fpsProbe.downgraded = true;
          tryDowngrade();
        }
      }
    }
  }

  function tryDowngrade() {
    const nextTier = tier === 'high' ? 'medium' : (tier === 'medium' ? 'low' : 'low');
    if (nextTier === tier) return;
    const nextSettings = TIER_SETTINGS[nextTier];
    // Apply new settings live
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, nextSettings.dpr));
    renderer.shadowMap.type = nextSettings.shadowType;
    sun.shadow.mapSize.set(nextSettings.shadowMap, nextSettings.shadowMap);
    if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    // Disable post passes if the new tier doesn't have them
    if (composer) {
      if (!nextSettings.bloom && bloomPass) bloomPass.enabled = false;
      if (!nextSettings.dof && bokehPass) bokehPass.enabled = false;
    }
    console.info(`[JMD3D] auto-downgrade: ${tier} → ${nextTier} (FPS probe)`);
    // Update exposed settings
    core.settings = nextSettings;
    core.tier = nextTier;
  }

  function frame() {
    if (!running) return;
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    tickFps(dt);
    for (let i = 0; i < updateHooks.length; i++) updateHooks[i](dt, t);
    if (composer && (settings.bloom || settings.dof)) {
      composer.render();
    } else {
      renderer.render(scene, camera);
    }
    rafId = requestAnimationFrame(frame);
  }

  function start() {
    if (running) return;
    running = true;
    clock.start();
    rafId = requestAnimationFrame(frame);
  }
  function stop() {
    running = false;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
  }

  // ---------- HDRI loading ----------
  const rgbeLoader = new RGBELoader();
  let envTexture = null;
  let currentMode = 'day';

  function applyEnvPreset(mode) {
    const preset = ENV_PRESETS[mode] || ENV_PRESETS.day;
    currentMode = mode;
    renderer.toneMappingExposure = preset.exposure;
    sun.color.setHex(preset.sun.color);
    sun.intensity = preset.sun.intensity;
    sun.position.set(...preset.sun.pos);
    hemi.color.setHex(preset.hemi.sky);
    hemi.groundColor.setHex(preset.hemi.ground);
    hemi.intensity = preset.hemi.intensity;
    rim.color.setHex(preset.rim.color);
    rim.intensity = preset.rim.intensity;
    rim.position.set(...preset.rim.pos);
    scene.fog = new THREE.FogExp2(preset.fog.color, preset.fog.density);
    scene.background = new THREE.Color(preset.fog.color);
    interiorLights.visible = preset.interiorOn;

    rgbeLoader.load(
      preset.hdri,
      (tex) => {
        tex.mapping = THREE.EquirectangularReflectionMapping;
        if (envTexture) envTexture.dispose();
        envTexture = tex;
        scene.environment = tex;
      },
      undefined,
      () => { scene.environment = null; }
    );
  }

  function setEnvironment(mode) {
    if (mode === currentMode) return;
    applyEnvPreset(mode);
  }

  applyEnvPreset('day');

  // ---------- Budget log (one-shot after 5s) ----------
  let budgetLogged = false;
  function logBudgetIfReady() {
    if (budgetLogged) return;
    budgetLogged = true;
    const info = renderer.info;
    console.info('[JMD3D] render budget:', {
      tier,
      geometries: info.memory.geometries,
      textures: info.memory.textures,
      programs: info.programs ? info.programs.length : 0,
      calls: info.render.calls,
      triangles: info.render.triangles
    });
  }
  setTimeout(logBudgetIfReady, 5000);

  function dispose() {
    stop();
    window.removeEventListener('resize', resize);
    if (envTexture) envTexture.dispose();
    if (composer) composer.dispose();
    renderer.dispose();
  }

  const core = {
    renderer, scene, camera, sun, hemi, rim, interiorLights,
    tier, settings, width, height,
    resize, start, stop, dispose, onUpdate,
    setEnvironment,
    getEnvironment() { return currentMode; },
    composer, renderPass, bloomPass, bokehPass
  };
  return core;
}