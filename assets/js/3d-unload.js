// ==========================================================================
// JAI MATA DI — SCENE 2: UNLOADING (Phase B)
// Tipper bed lifts, bricks/sand/gitti tumble out with deterministic curves,
// dust puffs, count HUD. Reads product unit options from window.JMD_DATA.
// No physics engine — deterministic animation curves + instanced particles.
// ==========================================================================
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { clamp, lerp, smoothstep } from './3d-utils.js';

const MATERIAL_COUNTS = { bricks: 180, sand: 120, gitti: 140 };

export function buildUnload(core, arrival) {
  const { scene } = core;
  const root = new THREE.Group();
  root.name = 'unload_root';
  root.position.set(-11, 0, 24.5); // where the truck parks
  scene.add(root);

  // --- Shared materials (placeholder — swap with KTX2 in Phase D) ---
  const brickMat = new THREE.MeshStandardMaterial({ color: 0xb93815, roughness: 0.9, metalness: 0.02 });
  const sandMat  = new THREE.MeshStandardMaterial({ color: 0xd4a373, roughness: 0.98, metalness: 0.0 });
  const gittiMat = new THREE.MeshStandardMaterial({ color: 0x2f3237, roughness: 0.85, metalness: 0.05 });

  // --- Geometry ---
  const brickGeo = new THREE.BoxGeometry(0.22, 0.09, 0.11);
  const gittiGeo = new THREE.DodecahedronGeometry(0.07, 0);
  const sandGeo  = new THREE.SphereGeometry(0.055, 6, 5);

  // --- Instanced meshes (one per material) ---
  function makeInstanced(geo, mat, count) {
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    mesh.castShadow = true;
    mesh.receiveShadow = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    root.add(mesh);
    return mesh;
  }
  const bricksMesh = makeInstanced(brickGeo, brickMat, MATERIAL_COUNTS.bricks);
  const sandMesh   = makeInstanced(sandGeo,  sandMat,  MATERIAL_COUNTS.sand);
  const gittiMesh  = makeInstanced(gittiGeo, gittiMat, MATERIAL_COUNTS.gitti);

  // --- Dust puff sprites ---
  const dustCanvas = document.createElement('canvas');
  dustCanvas.width = dustCanvas.height = 128;
  const dctx = dustCanvas.getContext('2d');
  const g = dctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(214,186,138,0.85)');
  g.addColorStop(0.5, 'rgba(198,168,118,0.35)');
  g.addColorStop(1, 'rgba(198,168,118,0)');
  dctx.fillStyle = g; dctx.fillRect(0, 0, 128, 128);
  const dustTex = new THREE.CanvasTexture(dustCanvas);

  const dustCount = 60;
  const dustGeo = new THREE.BufferGeometry();
  const dustPos = new Float32Array(dustCount * 3);
  const dustLife = new Float32Array(dustCount);
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    map: dustTex, size: 1.4, transparent: true, opacity: 0,
    depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  dust.frustumCulled = false;
  root.add(dust);

  // --- Bed pivot: bedGroup from arrival is used as the tilt target ---
  const bed = arrival.bedGroup;
  const bedRestY = bed.position.y;
  const bedPivotZ = 0; // pivot around x-axis at rear edge

  // --- Per-instance state (deterministic seeded values) ---
  const rng = (seed) => { let s = seed; return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; }; };

  function initInstances(mesh, count, seed, spreadX, spreadZ, seedY) {
    const rand = rng(seed);
    const states = [];
    for (let i = 0; i < count; i++) {
      states.push({
        startX: -1.35 + (rand() - 0.5) * spreadX,
        startZ: (rand() - 0.5) * spreadZ,
        startY: 1.45 + seedY + rand() * 0.15,
        outX: -4.3 - rand() * 1.1,       // ejected backward/left of bed
        outZ: (rand() - 0.5) * 2.4,
        outY: 0.08 + rand() * 0.06,      // resting on ground
        arc: 0.7 + rand() * 0.9,
        delay: rand() * 0.25,
        spinX: (rand() - 0.5) * 8,
        spinY: (rand() - 0.5) * 8,
        spinZ: (rand() - 0.5) * 8,
        size: 0.8 + rand() * 0.5
      });
    }
    return states;
  }

  // Determine what material the current truck load is (set by construction flow)
  let currentMaterial = 'bricks'; // 'bricks' | 'sand' | 'gitti'
  const state = {
    t: 0,                     // seconds since unload start
    phase: 'idle',            // idle | lifting | pouring | settling | done
    duration: { lift: 1.2, pour: 2.2, settle: 1.0 },
    totalTime: 0,
    pouredCount: { bricks: 0, sand: 0, gitti: 0 },
    progress: 0
  };

  // Precompute instance state for all materials
  const brickStates = initInstances(bricksMesh, MATERIAL_COUNTS.bricks, 17, 3.2, 1.5, 0.1);
  const sandStates  = initInstances(sandMesh,   MATERIAL_COUNTS.sand,   41, 3.0, 1.4, 0.15);
  const gittiStates = initInstances(gittiMesh,  MATERIAL_COUNTS.gitti,  73, 3.0, 1.4, 0.15);

  const dummy = new THREE.Object3D();

  function writeInstances(mesh, states, showFn) {
    const total = states.length;
    for (let i = 0; i < total; i++) {
      const s = states[i];
      const { visible, x, y, z, rx, ry, rz, scale } = showFn(s, i);
      if (!visible) {
        dummy.position.set(0, -50, 0);
        dummy.scale.set(0.0001, 0.0001, 0.0001);
      } else {
        dummy.position.set(x, y, z);
        dummy.rotation.set(rx, ry, rz);
        dummy.scale.set(scale, scale, scale);
      }
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  // --- Animation loop ---
  core.onUpdate((dt) => {
    if (state.phase === 'idle' || state.phase === 'done') return;

    state.t += dt;
    const { lift, pour, settle } = state.duration;

    // Phase 1: bed lifts
    if (state.t < lift) {
      const k = smoothstep(0, 1, state.t / lift);
      bed.rotation.z = k * 0.72; // ~41 degrees, front lifts
      bed.position.y = bedRestY + Math.sin(k * Math.PI) * 0.06;
      state.phase = 'lifting';
      state.progress = k * 0.3;
      dustMat.opacity = Math.min(0.55, dustMat.opacity + dt * 0.4);
    }
    // Phase 2: pour
    else if (state.t < lift + pour) {
      bed.rotation.z = 0.72;
      state.phase = 'pouring';
      const p = (state.t - lift) / pour;
      state.progress = 0.3 + smoothstep(0, 1, p) * 0.6;

      // activate only the current material stream
      const active = currentMaterial;
      const counts = {
        bricks: active === 'bricks' ? Math.floor(smoothstep(0, 1, p) * MATERIAL_COUNTS.bricks) : 0,
        sand:   active === 'sand'   ? Math.floor(smoothstep(0, 1, p) * MATERIAL_COUNTS.sand)   : 0,
        gitti:  active === 'gitti'  ? Math.floor(smoothstep(0, 1, p) * MATERIAL_COUNTS.gitti)  : 0
      };
      state.pouredCount = counts;

      // dust puffs near rear
      emitDust(dt, p);

      // bricks
      writeInstances(bricksMesh, brickStates, (s, i) => {
        if (i >= counts.bricks) return { visible: false };
        const localT = clamp((p - s.delay) / 0.75, 0, 1);
        if (localT <= 0) return { visible: false };
        const e = smoothstep(0, 1, localT);
        const x = lerp(s.startX, s.outX, e);
        const z = lerp(s.startZ, s.outZ, e);
        const yBase = lerp(s.startY, s.outY, e);
        const arc = Math.sin(e * Math.PI) * s.arc;
        const y = yBase + arc;
        return {
          visible: true, x, y, z,
          rx: localT * s.spinX, ry: localT * s.spinY, rz: localT * s.spinZ,
          scale: s.size
        };
      });

      writeInstances(sandMesh, sandStates, (s, i) => {
        if (i >= counts.sand) return { visible: false };
        const localT = clamp((p - s.delay) / 0.7, 0, 1);
        if (localT <= 0) return { visible: false };
        const e = smoothstep(0, 1, localT);
        const x = lerp(s.startX, s.outX, e);
        const z = lerp(s.startZ, s.outZ, e);
        const yBase = lerp(s.startY, s.outY, e);
        const arc = Math.sin(e * Math.PI) * s.arc;
        const y = yBase + arc;
        return {
          visible: true, x, y, z,
          rx: localT * s.spinX, ry: localT * s.spinY, rz: localT * s.spinZ,
          scale: s.size * 1.3
        };
      });

      writeInstances(gittiMesh, gittiStates, (s, i) => {
        if (i >= counts.gitti) return { visible: false };
        const localT = clamp((p - s.delay) / 0.72, 0, 1);
        if (localT <= 0) return { visible: false };
        const e = smoothstep(0, 1, localT);
        const x = lerp(s.startX, s.outX, e);
        const z = lerp(s.startZ, s.outZ, e);
        const yBase = lerp(s.startY, s.outY, e);
        const arc = Math.sin(e * Math.PI) * s.arc;
        const y = yBase + arc;
        return {
          visible: true, x, y, z,
          rx: localT * s.spinX, ry: localT * s.spinY, rz: localT * s.spinZ,
          scale: s.size
        };
      });
    }
    // Phase 3: settle
    else if (state.t < lift + pour + settle) {
      const p = (state.t - lift - pour) / settle;
      bed.rotation.z = 0.72 - smoothstep(0, 1, p) * 0.72;
      bed.position.y = bedRestY;
      state.progress = 0.9 + smoothstep(0, 1, p) * 0.1;
      dustMat.opacity = Math.max(0, dustMat.opacity - dt * 0.5);
      state.phase = 'settling';
    }
    // Done
    else {
      state.phase = 'done';
      state.progress = 1;
      bed.rotation.z = 0;
      dustMat.opacity = 0;
    }
  });

  function emitDust(dt, p) {
    const pos = dustGeo.attributes.position;
    for (let i = 0; i < dustCount; i++) {
      dustLife[i] -= dt;
      if (dustLife[i] <= 0) {
        dustLife[i] = 0.6 + Math.random() * 1.2;
        // near rear of bed
        pos.setXYZ(
          i,
          -4.4 + (Math.random() - 0.5) * 0.8,
          0.25 + Math.random() * 0.3,
          (Math.random() - 0.5) * 2.2
        );
      } else {
        pos.setY(i, pos.getY(i) + dt * 0.4);
        pos.setX(i, pos.getX(i) - dt * 0.5);
      }
    }
    pos.needsUpdate = true;
    dustMat.opacity = Math.min(0.6, 0.25 + p * 0.35);
  }

  // ========================================================================
  // PUBLIC API
  // ========================================================================
  return {
    root,
    state,
    bricksMesh, sandMesh, gittiMesh,
    /** startUnload('bricks' | 'sand' | 'gitti') */
    startUnload(material) {
      currentMaterial = material;
      state.t = 0;
      state.phase = 'lifting';
      state.progress = 0;
      state.pouredCount = { bricks: 0, sand: 0, gitti: 0 };
      // reset instancing
      writeInstances(bricksMesh, brickStates, () => ({ visible: false }));
      writeInstances(sandMesh,   sandStates,  () => ({ visible: false }));
      writeInstances(gittiMesh,  gittiStates, () => ({ visible: false }));
    },
    isDone() { return state.phase === 'done'; },
    getProgress() { return state.progress; },
    getPouredCount() { return state.pouredCount; },
    reset() {
      state.t = 0; state.phase = 'idle'; state.progress = 0;
      bed.rotation.z = 0;
      bed.position.y = bedRestY;
      dustMat.opacity = 0;
      writeInstances(bricksMesh, brickStates, () => ({ visible: false }));
      writeInstances(sandMesh,   sandStates,  () => ({ visible: false }));
      writeInstances(gittiMesh,  gittiStates, () => ({ visible: false }));
    },
    dispose() {
      root.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        const mats = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
        mats.forEach((m) => { if (m.map && m.map.dispose) m.map.dispose(); if (m.dispose) m.dispose(); });
      });
      scene.remove(root);
    }
  };
}