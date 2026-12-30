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
// PROCEDURAL FALLBACK HOUSE (used if house_stages.glb is absent)
// Builds a simple but readable 2-storey house with named stage groups so
// the scroll timeline is fully testable today.
// ============================================================================
function buildProceduralHouse(root) {
  const house = new THREE.Group();
  house.name = 'procedural_house';
  house.position.set(0, 0, 0);
  root.add(house);

  const W = 7.5, D = 6.5, FLOOR_H = 3.0, WALL_T = 0.22;
  const stageGroups = {};

  function g(name) {
    const grp = new THREE.Group();
    grp.name = 'stage_' + name;
    grp.visible = false;
    house.add(grp);
    stageGroups[name] = grp;
    return grp;
  }

  // Materials (placeholder — swap with KTX2 in Phase D)
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x8a8d91, roughness: 0.92 });
  const brickMat    = new THREE.MeshStandardMaterial({ color: 0xb93815, roughness: 0.9 });
  const sandMat     = new THREE.MeshStandardMaterial({ color: 0xd4a373, roughness: 0.97 });
  const plasterMat  = new THREE.MeshStandardMaterial({ color: 0xece7dc, roughness: 0.95 });
  const paintMat    = new THREE.MeshStandardMaterial({ color: 0xf4efe4, roughness: 0.8 });
  const floorMat    = new THREE.MeshStandardMaterial({ color: 0x6d6a63, roughness: 0.7, metalness: 0.05 });
  const roofMat     = new THREE.MeshStandardMaterial({ color: 0x4b4e52, roughness: 0.85 });
  const glassMat    = new THREE.MeshStandardMaterial({ color: 0x8fb7d4, roughness: 0.08, metalness: 0.5, transparent: true, opacity: 0.65 });
  const woodMat     = new THREE.MeshStandardMaterial({ color: 0x6b3a1f, roughness: 0.7 });
  const metalMat    = new THREE.MeshStandardMaterial({ color: 0x2a2c2f, roughness: 0.4, metalness: 0.8 });

  // --- 0: plot ---
  {
    const grp = g('00_plot');
    const pegs = new THREE.Group();
    const pegGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.45, 6);
    const pegMat = new THREE.MeshStandardMaterial({ color: 0xf2efe6, roughness: 0.8 });
    [[-W/2-1, -D/2-1],[W/2+1,-D/2-1],[W/2+1,D/2+1],[-W/2-1,D/2+1]].forEach(([x,z]) => {
      const p = new THREE.Mesh(pegGeo, pegMat);
      p.position.set(x, 0.22, z);
      pegs.add(p);
    });
    grp.add(pegs);
    grp.visible = true; // plot is always visible from start
  }

  // --- 1: excavation ---
  {
    const grp = g('01_excavation');
    const trench = new THREE.Mesh(new THREE.BoxGeometry(W + 1.5, 0.35, D + 1.5), new THREE.MeshStandardMaterial({ color: 0x5a4632, roughness: 1 }));
    trench.position.set(0, -0.18, 0);
    trench.receiveShadow = true;
    grp.add(trench);
  }

  // --- 2: foundation ---
  {
    const grp = g('02_foundation');
    // Plinth beam ring
    const plinthH = 0.7;
    const longBeam = new THREE.BoxGeometry(W + 0.6, plinthH, 0.5);
    const shortBeam = new THREE.BoxGeometry(0.5, plinthH, D + 0.6);
    const beam1 = new THREE.Mesh(longBeam, concreteMat); beam1.position.set(0, plinthH/2 - 0.1, -D/2 - 0.15);
    const beam2 = new THREE.Mesh(longBeam, concreteMat); beam2.position.set(0, plinthH/2 - 0.1, D/2 + 0.15);
    const beam3 = new THREE.Mesh(shortBeam, concreteMat); beam3.position.set(-W/2 - 0.15, plinthH/2 - 0.1, 0);
    const beam4 = new THREE.Mesh(shortBeam, concreteMat); beam4.position.set(W/2 + 0.15, plinthH/2 - 0.1, 0);
    [beam1, beam2, beam3, beam4].forEach(b => { b.castShadow = true; b.receiveShadow = true; grp.add(b); });
    // Floor slab
    const slab = new THREE.Mesh(new THREE.BoxGeometry(W + 0.4, 0.25, D + 0.4), concreteMat);
    slab.position.set(0, 0.15, 0);
    slab.receiveShadow = true;
    grp.add(slab);
  }

  // --- 3: columns ---
  {
    const grp = g('03_columns');
    const colGeo = new THREE.BoxGeometry(0.5, FLOOR_H * 2, 0.5);
    const positions = [
      [-W/2 + 0.25, -D/2 + 0.25], [W/2 - 0.25, -D/2 + 0.25],
      [W/2 - 0.25, D/2 - 0.25], [-W/2 + 0.25, D/2 - 0.25],
      [-W/2 + 0.25, 0], [W/2 - 0.25, 0],
      [0, -D/2 + 0.25], [0, D/2 - 0.25]
    ];
    positions.forEach(([x, z]) => {
      const col = new THREE.Mesh(colGeo, concreteMat);
      col.position.set(x, FLOOR_H, z);
      col.castShadow = true; col.receiveShadow = true;
      grp.add(col);
    });
  }

  // --- 4: walls (InstancedMesh bricks + mortar backing) ---
  // We build a low wall band on the ground floor; bricks revealed row-by-row.
  const wallBrickCount = 360;
  const brickInstanceGeo = new THREE.BoxGeometry(0.24, 0.11, 0.11);
  const wallBricks = new THREE.InstancedMesh(brickInstanceGeo, brickMat, wallBrickCount);
  wallBricks.castShadow = true;
  wallBricks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  wallBricks.name = 'wall_bricks_instanced';
  {
    const grp = g('04_walls');
    grp.add(wallBricks);
  }

  // Compute brick layout (deterministic) — 4 walls of the ground floor
  // Wall thickness 0.22, brick 0.24 x 0.11 x 0.11 in local space
  const brickTransforms = [];
  {
    const brickW = 0.24, brickH = 0.11, brickD = 0.11;
    const mortarGap = 0.012;
    const rows = Math.floor((FLOOR_H * 0.95) / (brickH + mortarGap)); // ~24 rows
    const bw = W - 0.5;  // inner span between columns
    const bd = D - 0.5;
    const rowsPerWall = rows;

    function addWallRun(startX, startZ, dirX, dirZ, length, rowsCount, offsetX, offsetZ) {
      const stepX = dirX * (brickW + mortarGap);
      const stepZ = dirZ * (brickD + mortarGap);
      const bricksInRow = Math.floor(length / (brickW + mortarGap));
      for (let r = 0; r < rowsCount; r++) {
        const y = 0.3 + brickH / 2 + r * (brickH + mortarGap);
        const rowShift = (r % 2 === 0) ? 0 : 0.5;
        for (let b = 0; b < bricksInRow; b++) {
          const bx = startX + stepX * (b + rowShift) + offsetX;
          const bz = startZ + stepZ * (b + rowShift) + offsetZ;
          brickTransforms.push({
            x: bx, y, z: bz,
            // rotate along wall direction
            ry: Math.atan2(dirX, dirZ),
            row: r
          });
        }
      }
    }

    // North wall (along X)
    addWallRun(-bw / 2, -D / 2 + 0.25, 1, 0, bw, rowsPerWall, 0, 0);
    // South wall
    addWallRun(-bw / 2, D / 2 - 0.25, 1, 0, bw, rowsPerWall, 0, 0);
    // West wall (along Z) — leave door gap in middle
    addWallRun(-W / 2 + 0.25, -bd / 2, 0, 1, bd * 0.3, rowsPerWall, 0, 0);
    addWallRun(-W / 2 + 0.25, bd * 0.25, 0, 1, bd * 0.3, rowsPerWall, 0, 0);
    // East wall
    addWallRun(W / 2 - 0.25, -bd / 2, 0, 1, bd, rowsPerWall, 0, 0);
  }

  // --- 5: lintel ---
  {
    const grp = g('05_lintel');
    const lintelH = 0.25;
    const l1 = new THREE.Mesh(new THREE.BoxGeometry(W - 0.5, lintelH, 0.3), concreteMat); l1.position.set(0, FLOOR_H - 0.15, -D/2 + 0.25);
    const l2 = l1.clone(); l2.position.z = D/2 - 0.25;
    const l3 = new THREE.Mesh(new THREE.BoxGeometry(0.3, lintelH, D - 0.5), concreteMat); l3.position.set(-W/2 + 0.25, FLOOR_H - 0.15, 0);
    const l4 = l3.clone(); l4.position.x = W/2 - 0.25;
    [l1, l2, l3, l4].forEach(m => { m.castShadow = true; grp.add(m); });
  }

  // --- 6: roof ---
  {
    const grp = g('06_roof');
    const slab = new THREE.Mesh(new THREE.BoxGeometry(W + 0.4, 0.25, D + 0.4), roofMat);
    slab.position.set(0, FLOOR_H * 2 - 0.125, 0);
    slab.castShadow = true; slab.receiveShadow = true;
    grp.add(slab);
    // Parapet
    const pH = 0.9, pT = 0.18;
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(W + 0.4, pH, pT), roofMat); p1.position.set(0, FLOOR_H * 2 + pH / 2, -D/2 - 0.05);
    const p2 = p1.clone(); p2.position.z = D/2 + 0.05;
    const p3 = new THREE.Mesh(new THREE.BoxGeometry(pT, pH, D + 0.4), roofMat); p3.position.set(-W/2 - 0.05, FLOOR_H * 2 + pH / 2, 0);
    const p4 = p3.clone(); p4.position.x = W/2 + 0.05;
    [p1, p2, p3, p4].forEach(m => { m.castShadow = true; grp.add(m); });
  }

  // --- 7: electrical (thin orange conduits) ---
  {
    const grp = g('07_electrical');
    const conduitMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.5 });
    const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 2.2, 0.04), conduitMat); c1.position.set(-W/2 + 0.6, 1.6, -D/2 + 0.3);
    const c2 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.04, 0.04), conduitMat); c2.position.set(-1.5, 2.65, -D/2 + 0.3);
    grp.add(c1, c2);
    // Meter box
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.45, 0.12), new THREE.MeshStandardMaterial({ color: 0xe4e6e8 }));
    box.position.set(-W/2 + 0.6, 1.35, -D/2 + 0.3);
    grp.add(box);
  }

  // --- 8: plumbing (blue pipes) ---
  {
    const grp = g('08_plumbing');
    const pipeMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.45 });
    const p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.8, 8), pipeMat); p1.position.set(W/2 - 0.6, 1.4, -D/2 + 0.35);
    const p2 = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.8, 8), pipeMat); p2.position.set(W/2 - 0.6, 1.4, D/2 - 0.35);
    grp.add(p1, p2);
  }

  // --- 9: plaster (slightly larger shell over walls) ---
  {
    const grp = g('09_plaster');
    const shellMat = plasterMat;
    // Four exterior shells — thin boxes over the brick walls
    const s1 = new THREE.Mesh(new THREE.BoxGeometry(W - 0.1, FLOOR_H * 0.95, 0.06), shellMat); s1.position.set(0, 0.3 + FLOOR_H * 0.475, -D/2 + 0.13);
    const s2 = s1.clone(); s2.position.z = D/2 - 0.13;
    const s3 = new THREE.Mesh(new THREE.BoxGeometry(0.06, FLOOR_H * 0.95, D - 0.1), shellMat); s3.position.set(-W/2 + 0.13, 0.3 + FLOOR_H * 0.475, 0);
    const s4 = s3.clone(); s4.position.x = W/2 - 0.13;
    [s1, s2, s3, s4].forEach(m => { m.castShadow = true; m.receiveShadow = true; grp.add(m); });
  }

  // --- 10: flooring ---
  {
    const grp = g('10_flooring');
    const floor1 = new THREE.Mesh(new THREE.BoxGeometry(W - 0.5, 0.06, D - 0.5), floorMat);
    floor1.position.set(0, 0.32, 0);
    floor1.receiveShadow = true;
    grp.add(floor1);
    const floor2 = floor1.clone(); floor2.position.y = FLOOR_H + 0.32;
    grp.add(floor2);
  }

  // --- 11: paint ---
  {
    const grp = g('11_paint');
    // Same as plaster but painted — place slightly inside
    const s1 = new THREE.Mesh(new THREE.BoxGeometry(W - 0.2, FLOOR_H * 0.95, 0.04), paintMat); s1.position.set(0, 0.3 + FLOOR_H * 0.475, -D/2 + 0.16);
    const s2 = s1.clone(); s2.position.z = D/2 - 0.16;
    const s3 = new THREE.Mesh(new THREE.BoxGeometry(0.04, FLOOR_H * 0.95, D - 0.2), paintMat); s3.position.set(-W/2 + 0.16, 0.3 + FLOOR_H * 0.475, 0);
    const s4 = s3.clone(); s4.position.x = W/2 - 0.16;
    [s1, s2, s3, s4].forEach(m => grp.add(m));
  }

  // --- 12: doors & windows ---
  {
    const grp = g('12_doors');
    // Front door
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.1, 0.08), woodMat);
    door.position.set(0, 1.4, D/2 - 0.2);
    grp.add(door);
    // Windows
    const winGeo = new THREE.BoxGeometry(1.1, 1.2, 0.06);
    [[-2.2, -D/2 + 0.16], [2.2, -D/2 + 0.16], [-2.2, D/2 - 0.16], [2.2, D/2 - 0.16]].forEach(([x, z]) => {
      const w = new THREE.Mesh(winGeo, glassMat);
      w.position.set(x, 1.75, z);
      grp.add(w);
    });
  }

  // --- 13: railing & boundary wall ---
  {
    const grp = g('13_railing');
    // Boundary wall (4 sides, low)
    const bwH = 1.4, bwT = 0.18;
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(W + 3, bwH, bwT), brickMat); b1.position.set(0, bwH / 2, -D/2 - 1.5);
    const b2 = b1.clone(); b2.position.z = D/2 + 1.5;
    const b3 = new THREE.Mesh(new THREE.BoxGeometry(bwT, bwH, D + 3), brickMat); b3.position.set(-W/2 - 1.5, bwH / 2, 0);
    const b4 = b3.clone(); b4.position.x = W/2 + 1.5;
    [b1, b2, b3, b4].forEach(m => { m.castShadow = true; m.receiveShadow = true; grp.add(m); });

    // Roof railing (metal bars)
    const railY = FLOOR_H * 2 + 0.9 + 0.35;
    for (let i = -3; i <= 3; i++) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.9, 6), metalMat);
      bar.position.set(i * 0.8, railY, D/2 + 0.05);
      grp.add(bar);
    }
  }

  // --- 14: garden & gate ---
  {
    const grp = g('14_garden');
    // Gate bars
    for (let i = -2; i <= 2; i++) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.3, 6), metalMat);
      bar.position.set(i * 0.28, 0.65, D/2 + 1.5);
      grp.add(bar);
    }
    // Simple shrubs
    const shrubMat = new THREE.MeshStandardMaterial({ color: 0x3f6b3f, roughness: 0.9 });
    [[-3.5, D/2 + 1.0], [-2.9, D/2 + 1.1], [3.5, D/2 + 1.0]].forEach(([x, z]) => {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 8), shrubMat);
      s.position.set(x, 0.35, z);
      s.castShadow = true;
      grp.add(s);
    });
  }

  return {
    house,
    stageGroups,
    wallBricks,
    brickTransforms,
    // method to update brick row visibility (0..1 progress across all rows)
    setBrickProgress(p) {
      const total = brickTransforms.length;
      const maxRow = 24;
      const visibleRows = Math.floor(p * maxRow);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < wallBrickCount; i++) {
        if (i < total) {
          const bt = brickTransforms[i];
          const isVisible = bt.row < visibleRows;
          if (isVisible) {
            dummy.position.set(bt.x, bt.y, bt.z);
            dummy.rotation.set(0, bt.ry, 0);
            dummy.scale.set(1, 1, 1);
          } else {
            dummy.position.set(0, -50, 0);
            dummy.scale.set(0.0001, 0.0001, 0.0001);
          }
        } else {
          dummy.position.set(0, -50, 0);
          dummy.scale.set(0.0001, 0.0001, 0.0001);
        }
        dummy.updateMatrix();
        wallBricks.setMatrixAt(i, dummy.matrix);
      }
      wallBricks.instanceMatrix.needsUpdate = true;
    }
  };
}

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
  const proc = buildProceduralHouse(root);
  houseApi = proc;
  usingProcedural = true;

  // Try GLB in background; if found, swap in
  loader.load(
    'assets/3d/models/house_stages.glb',
    (gltf) => {
      // Hide procedural, mount GLB
      proc.house.visible = false;
      glbRoot = gltf.scene;
      glbRoot.name = 'house_glb';
      root.add(glbRoot);
      // GLB nodes with names "stage_XX_*" will be toggled by the timeline
      const stageMap = {};
      glbRoot.traverse((o) => {
        if (o.name && o.name.startsWith('stage_')) {
          const key = o.name.replace('stage_', '');
          if (!stageMap[key]) stageMap[key] = [];
          stageMap[key].push(o);
        }
      });
      houseApi = {
        house: glbRoot,
        stageGroups: stageMap,
        usingGLB: true,
        setBrickProgress() { /* handled by GLB animation hooks in Phase C */ }
      };
      usingProcedural = false;
      window.__JMD_3D_CONSTRUCTION_SOURCE__ = 'glb';
    },
    undefined,
    () => {
      // GLB missing — keep procedural fallback (no error)
      window.__JMD_3D_CONSTRUCTION_SOURCE__ = 'procedural';
    }
  );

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
    // Start when section top enters, end when bottom leaves
    const start = vh * 0.9;     // start a bit before top hits
    const end = -rect.height + vh * 0.1;
    const total = start - end;
    if (total <= 0) return 0;
    const t = (start - rect.top) / total;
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