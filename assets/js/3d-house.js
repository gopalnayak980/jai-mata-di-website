// ==========================================================================
// JAI MATA DI — SCENE 4: FINISHED HOUSE (Phase C)
// Day/evening/night toggle, interior lights, 360° orbit (OrbitControls),
// before/after slider. Wraps the finished house from 3d-construction.
// ==========================================================================
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { OrbitControls } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/controls/OrbitControls.js';

export function buildHouse(core, construction) {
  const { scene, camera, renderer, interiorLights } = core;

  // --- Orbit controls (enabled only when house scene is active) ---
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minDistance = 6;
  controls.maxDistance = 30;
  controls.maxPolarAngle = Math.PI * 0.485; // don't go under the ground
  controls.target.set(0, 3, 0);
  controls.enabled = false;

  // Save the "arrival" camera pose so we can return to it
  const arrivalCamera = {
    pos: camera.position.clone(),
    target: new THREE.Vector3(0, 1.5, 0)
  };

  // --- Interior lights (added to core.interiorLights group) ---
  const interiorLightSpecs = [
    { pos: [0, 2.4, 0],      intensity: 12, color: 0xffe9c4, distance: 10 },  // living
    { pos: [-2.2, 2.4, -1.8], intensity: 9,  color: 0xffe9c4, distance: 8 },   // bedroom 1
    { pos: [ 2.2, 2.4, -1.8], intensity: 9,  color: 0xffe9c4, distance: 8 },   // bedroom 2
    { pos: [ 2.2, 2.4,  1.8], intensity: 9,  color: 0xffe9c4, distance: 8 },   // kitchen
    { pos: [-2.2, 2.4,  1.8], intensity: 7,  color: 0xffe9c4, distance: 7 },   // bathroom
    { pos: [0, 5.4, 0],       intensity: 10, color: 0xffe9c4, distance: 9 }    // terrace
  ];
  interiorLightSpecs.forEach((s) => {
    const light = new THREE.PointLight(s.color, s.intensity, s.distance, 2);
    light.position.set(...s.pos);
    light.castShadow = false;
    interiorLights.add(light);
  });

  // --- State ---
  const state = {
    mode: 'off',              // 'off' (construction) | 'house' (finished)
    beforeAfter: 1,           // 0 = plot, 1 = finished house
    dayMode: 'day',           // 'day' | 'evening' | 'night'
    orbitEnabled: false
  };

  // --- Before/After: a vertical plane that "wipes" the house vs plot ---
  // We use a large plane with a shader that draws the finished house side
  // on the right of the cursor and hides everything on the left. Simplest
  // implementation: toggle visibility of the construction root and the
  // finished house by position along X using onBeforeRender-style override.
  // For Phase C we implement before/after as a CSS overlay slider — the JS
  // exposes the current value and the renderer keeps the same scene.
  // The CSS slider visually clips the canvas via clip-path — zero shader cost.

  // --- Show the finished house (call after construction reaches stage 14) ---
  function showFinished() {
    state.mode = 'house';
    state.beforeAfter = 1;
    // Enable orbit
    controls.enabled = true;
    state.orbitEnabled = true;
    // Camera: pull back for orbit
    camera.position.set(11, 6, 14);
    controls.target.set(0, 3, 0);
    controls.update();
    // Default day mode
    core.setEnvironment(state.dayMode);
  }

  function showConstruction() {
    state.mode = 'off';
    controls.enabled = false;
    state.orbitEnabled = false;
    camera.position.copy(arrivalCamera.pos);
    camera.lookAt(arrivalCamera.target);
    core.setEnvironment('day');
  }

  function setDayMode(mode) {
    if (mode !== 'day' && mode !== 'evening' && mode !== 'night') return;
    state.dayMode = mode;
    core.setEnvironment(mode);
  }

  function setBeforeAfter(v) {
    state.beforeAfter = Math.max(0, Math.min(1, v));
    // Visual clipping is done by CSS (clip-path) on the canvas — JS just
    // publishes the value for the UI to use.
    const canvas = renderer.domElement;
    if (state.beforeAfter < 1) {
      canvas.style.clipPath = `inset(0 0 0 ${state.beforeAfter * 100}%)`;
    } else {
      canvas.style.clipPath = '';
    }
  }

  // Reset clip when leaving the finished-house scene
  function resetClip() {
    renderer.domElement.style.clipPath = '';
  }

  // --- Update loop: damp orbit controls while enabled ---
  core.onUpdate(() => {
    if (controls.enabled) controls.update();
  });

  return {
    controls,
    state,
    showFinished,
    showConstruction,
    setDayMode,
    setBeforeAfter,
    resetClip,
    dispose() {
      controls.dispose();
      resetClip();
      // Remove interior lights
      while (interiorLights.children.length) {
        const child = interiorLights.children.pop();
        if (child.dispose) child.dispose();
      }
    }
  };
}
