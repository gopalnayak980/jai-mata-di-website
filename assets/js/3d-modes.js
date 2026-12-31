// ==========================================================================
// JAI MATA DI — 3D MODES (Blueprint + Clay)
// Toggle between:
//   - 'built'      (default) — full materials
//   - 'blueprint'  — wireframe + navy grid + cyan linework
//   - 'clay'       — monochrome architectural model
// Non-destructive: original materials are cached and restored.
// ==========================================================================
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

export function buildModes(core, sectionEl) {
  const { scene, renderer } = core;

  let currentMode = 'built';
  const originalMaterials = new Map(); // mesh → original material
  let originalFog = scene.fog;
  let originalBackground = scene.background;
  const originalClear = renderer.getClearColor(new THREE.Color()).clone(); // ← .clone() fix
  const originalClearAlpha = renderer.getClearAlpha();
  let originalExposure = renderer.toneMappingExposure;

  // Cache original materials (once)
  function cacheOriginals() {
    if (originalMaterials.size > 0) return;
    scene.traverse((o) => {
      if (o.isMesh && o.material) {
        originalMaterials.set(o, o.material);
      }
    });
  }

  // --- Blueprint material factory ---
  function makeBlueprintMaterial() {
    return new THREE.MeshBasicMaterial({
      color: 0x00e5ff,
      wireframe: true,
      transparent: true,
      opacity: 0.85,
      depthWrite: false
    });
  }

  // --- Clay material factory ---
  function makeClayMaterial() {
    return new THREE.MeshStandardMaterial({
      color: 0xd8d4cc,
      roughness: 0.85,
      metalness: 0.0,
      flatShading: false
    });
  }

  // --- Apply blueprint mode ---
  function applyBlueprint() {
    cacheOriginals();
    const bpMat = makeBlueprintMaterial();
    scene.traverse((o) => {
      if (o.isMesh) {
        o.material = bpMat;
      }
    });
    // Background + fog
    scene.background = new THREE.Color(0x071b33);
    scene.fog = new THREE.FogExp2(0x071b33, 0.012);
    renderer.setClearColor(0x071b33, 1);
    renderer.toneMappingExposure = 1.0;
    sectionEl.classList.add('jmd3d-mode-blueprint');
    sectionEl.classList.remove('jmd3d-mode-clay');
  }

  // --- Apply clay mode ---
  function applyClay() {
    cacheOriginals();
    const clayMat = makeClayMaterial();
    scene.traverse((o) => {
      if (o.isMesh) {
        if (originalMaterials.get(o)?.transparent) return; // glass and water stay see-through
        o.material = clayMat;
      }
    });
    scene.background = new THREE.Color(0xdfe0e2);
    scene.fog = new THREE.FogExp2(0xdfe0e2, 0.004);
    renderer.setClearColor(0xdfe0e2, 1);
    renderer.toneMappingExposure = 0.85;
    sectionEl.classList.add('jmd3d-mode-clay');
    sectionEl.classList.remove('jmd3d-mode-blueprint');
  }

  // --- Restore built mode ---
  function applyBuilt() {
    originalMaterials.forEach((mat, mesh) => {
      mesh.material = mat;
    });
    scene.fog = originalFog;
    scene.background = originalBackground;
    renderer.setClearColor(originalClear, originalClearAlpha);
    renderer.toneMappingExposure = originalExposure;
    sectionEl.classList.remove('jmd3d-mode-blueprint', 'jmd3d-mode-clay');
  }

  // --- Public: set mode ---
  function setMode(mode) {
    if (mode === currentMode) return;
    // remember the current sky (day / evening / night) before leaving 'built'
    if (currentMode === 'built') {
      originalFog = scene.fog;
      originalBackground = scene.background;
      originalExposure = renderer.toneMappingExposure;
    }
    currentMode = mode;
    if (mode === 'blueprint') applyBlueprint();
    else if (mode === 'clay') applyClay();
    else applyBuilt();
  }

  return {
    setMode,
    getMode: () => currentMode,
    dispose() {
      applyBuilt();
      originalMaterials.clear();
    }
  };
}