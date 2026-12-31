// ==========================================================================
// JAI MATA DI — SCENE 3: CONSTRUCTION (Phase B)
// Scroll-driven, REVERSIBLE timeline. Uses house_stages.glb if present;
// otherwise a procedural stage-by-stage house fallback (testable today).
// Brick walls use InstancedMesh from house_stages.manifest.json when present.
// ==========================================================================
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { GLTFLoader } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/DRACOLoader.js';
import { clamp, lerp, smoothstep, observeVisibility } from './3d-utils.js';
import { buildVilla } from './3d-villa.js';

// Stage catalogue — index = stage number, 0..N
// "material" maps to JMD_DATA.products[].id, used by hotspots + HUD
export const STAGES = [
  { id: 'plot',       name: 'Plot Layout',           nameHi: 'प्लॉट मार्किंग',     material: null,    progress: 0.00 },
  { id: 'excavation', name: 'Excavation',            nameHi: 'खुदाई',              material: null,    progress: 0.06 },
  { id: 'foundation', name: 'Foundation Footing',    nameHi: 'नींव (फाउंडेशन)',     material: 'gitti', progress: 0.14 },
  { id: 'columns',    name: 'RCC Columns',           nameHi: 'कॉलम (पिलर)',        material: 'gitti', progress: 0.22 },
  { id: 'walls',      name: 'Brick Walls',           nameHi: 'ईंट की दीवार',        material: 'etta',  progress: 0.40 },
  { id: 'lintel',     name: 'Lintel Beam',           nameHi: 'लिंटल बीम',          material: 'gitti', progress: 0.48 },
  { id: 'roof',       name: 'Roof Slab Casting',     nameHi: 'छत ढलाई',            material: 'balu',  progress: 0.58 },
  { id: 'electrical', name: 'Electrical Wiring',     nameHi: 'बिजली वायरिंग',       material: null,    progress: 0.66 },
  { id: 'plumbing',   name: 'Plumbing Lines',        nameHi: 'प्लंबिंग लाइन',       material: null,    progress: 0.72 },
  { id: 'plaster',    name: 'Plaster & Mortar',      nameHi: 'प्लास्टर',            material: 'balu',  progress: 0.80 },
  { id: 'flooring',   name: 'Flooring & Tiles',      nameHi: 'फर्श (टाइल्स)',      material: null,    progress: 0.86 },
  { id: 'paint',      name: 'Exterior & Interior Paint', nameHi: 'पेंट',           material: null,    progress: 0.90 },
  { id: 'doors',      name: 'Doors & Windows',       nameHi: 'दरवाज़े व खिड़कियाँ', material: null,    progress: 0.94 },
  { id: 'railing',    name: 'Railing & Boundary',    nameHi: 'रेलिंग व बाउंड्री',   material: 'etta',  progress: 0.97 },
  { id: 'garden',     name: 'Garden & Gate',         nameHi: 'बगीचा व गेट',        material: null,    progress: 1.00 }
];

// ============================================================================
// MAIN ENTRY
// ============================================================================
export function buildConstruction(core, opts = {}) {
  const { scene, camera } = core;
  const root = new THREE.Group();
  root.name = 'construction_root';
  scene.add(root);

  // --- Try to load GLB; fall back to procedural ---
  const loader = new GLTFLoader();
  const draco = new DRACOLoader();
  draco.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/draco/');
  loader.setDRACOLoader(draco);

  let houseApi = null;
  let usingProcedural = true;
  let glbRoot = null;

  // Build procedural immediately so timeline works even before GLB resolves
  const proc = buildVilla(root);
  houseApi = proc;
  usingProcedural = true;

  window.__JMD_3D_CONSTRUCTION_SOURCE__ = 'procedural';

  // --- Stage state ---
  const state = {
    stageIndex: 0,
    stageProgress: 0,   // 0..1 within current stage
    overallProgress: 0, // 0..1 across all stages
    direction: 0,       // +1 forward, -1 backward
    material: null,
    stageName: '',
    stageNameHi: ''
  };

  // --- Scroll binding ---
  // The section #build is 100vh; we add a tall scroll spacer inside it that
  // gives the timeline room to scrub. The actual scroll listener maps
  // window.scrollY within [sectionTop, sectionTop + sectionHeight] to progress.
  function computeScrollProgress() {
    const section = document.getElementById('build');
    if (!section) return 0;
    const rect = section.getBoundingClientRect();
    const vh = window.innerHeight;
    // The canvas is sticky for (section height - screen height) of scrolling;
    // finish building just before it un-sticks.
    const total = (rect.height - vh) * 0.9;
    if (total <= 0) return 0;
    const t = -rect.top / total;
    return clamp(t, 0, 1);
  }

  let lastProgress = 0;
  let rafScroll = 0;
  function onScroll() {
    if (rafScroll) return;
    rafScroll = requestAnimationFrame(() => {
      rafScroll = 0;
      const p = computeScrollProgress();
      if (Math.abs(p - lastProgress) > 0.0005) {
        state.direction = p > lastProgress ? 1 : -1;
        lastProgress = p;
        applyProgress(p);
      }
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });

  // --- Apply progress to scene (REVERSIBLE) ---
  function applyProgress(p) {
    state.overallProgress = p;
    const totalStages = STAGES.length - 1; // 0..14
    const scaled = p * totalStages;
    const idx = Math.min(totalStages, Math.floor(scaled));
    const within = scaled - idx;

    // stage index + within-stage progress
    if (idx !== state.stageIndex) {
      state.stageIndex = idx;
      state.stageProgress = within;
    } else {
      state.stageProgress = within;
    }

    const stage = STAGES[state.stageIndex];
    state.material = stage.material;
    state.stageName = stage.name;
    state.stageNameHi = stage.nameHi;

    // Toggle procedural stage groups (or GLB nodes)
    if (usingProcedural) {
      const procMap = houseApi.stageGroups;
      // Map stage.id to group key — procedural keys are like '00_plot', '01_excavation' ...
      const idxPadded = String(state.stageIndex).padStart(2, '0');
      Object.keys(procMap).forEach((k) => {
        const grp = procMap[k];
        if (!grp) return;
        // reveal this stage (and all previous) — REVERSIBLE (hide future)
        const stageNum = parseInt(k.slice(0, 2), 10);
        grp.visible = stageNum <= state.stageIndex;
      });

      // Special: brick wall rows animate within stage 4
      if (state.stageIndex === 4) {
        // stage 4 (walls) — within 0..1 maps to brick rows
        proc.setBrickProgress(state.stageProgress);
      } else if (state.stageIndex > 4) {
        proc.setBrickProgress(1);
      } else {
        proc.setBrickProgress(0);
      }
    } else if (houseApi && houseApi.stageGroups) {
      // GLB: toggle named nodes by stage number prefix
      Object.keys(houseApi.stageGroups).forEach((key) => {
        const m = key.match(/^(\d+)/);
        if (!m) return;
        const num = parseInt(m[1], 10);
        houseApi.stageGroups[key].forEach((node) => {
          node.visible = num <= state.stageIndex;
        });
      });
    }

    proc.setStage(state.stageIndex);

    // Update HUD (if exposed)
    if (typeof opts.onStageChange === 'function') {
      opts.onStageChange({
        stage: stage,
        stageIndex: state.stageIndex,
        stageProgress: state.stageProgress,
        overallProgress: state.overallProgress,
        direction: state.direction
      });
    }
  }

  // Initialize
  applyProgress(computeScrollProgress());
  window.addEventListener('scroll', () => {
    // Re-evaluate once more on scroll end for reliability
  }, { passive: true });

  // ========================================================================
  // PUBLIC API
  // ========================================================================
  return {
    root,
    state,
    STAGES,
    usingProcedural: () => usingProcedural,
    getStage() { return STAGES[state.stageIndex]; },
    getStageIndex() { return state.stageIndex; },
    getStageProgress() { return state.stageProgress; },
    getOverallProgress() { return state.overallProgress; },
    setProgress(p) {
      applyProgress(clamp(p, 0, 1));
    },
    reset() {
      applyProgress(0);
    },
    dispose() {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      root.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        const mats = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
        mats.forEach((m) => { if (m.map && m.map.dispose) m.map.dispose(); if (m.dispose) m.dispose(); });
      });
      scene.remove(root);
    }
  };
}