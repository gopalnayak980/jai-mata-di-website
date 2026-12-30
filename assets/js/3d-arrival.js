// ==========================================================================
// JAI MATA DI — SCENE 1: ARRIVAL (Phase A)
// Empty plot + procedural signboard + procedural tipper truck.
// Truck drives in, wheels rotate + steer, suspension bobs, dust, headlights,
// idle engine audio (muted by default).
// PLACEHOLDERS: signboard, truck, dust sprite, audio.
// ==========================================================================
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { clamp, lerp, smoothstep, makeCanvasTexture } from './3d-utils.js';

export function buildArrival(core) {
  const { scene, camera, sun } = core;
  const root = new THREE.Group();
  root.name = 'arrival_root';
  scene.add(root);

  // ========================================================================
  // GROUND + SOIL (PLACEHOLDER materials — swap with KTX2 in Phase B)
  // ========================================================================
  const groundCanvas = makeCanvasTexture((ctx, w, h) => {
    ctx.fillStyle = '#3a2c1f';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 4000; i++) {
      const x = Math.random() * w, y = Math.random() * h;
      const r = Math.random() * 2 + 0.5;
      const shade = 40 + Math.floor(Math.random() * 40);
      ctx.fillStyle = `rgb(${shade + 10},${shade},${shade - 10})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }, 512, 512);

  const groundTex = new THREE.CanvasTexture(groundCanvas);
  groundTex.wrapS = groundTex.wrapT = THREE.RepeatWrapping;
  groundTex.repeat.set(10, 10);
  groundTex.colorSpace = THREE.SRGBColorSpace;

  const groundMat = new THREE.MeshStandardMaterial({
    map: groundTex, roughness: 0.96, metalness: 0.02, color: 0x8a7355
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 120, 1, 1), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  ground.name = 'ground_plot';
  root.add(ground);

  // Plot markings (white pegs + rope lines) for the "empty plot" feel
  const pegGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.5, 6);
  const pegMat = new THREE.MeshStandardMaterial({ color: 0xf2efe6, roughness: 0.8 });
  const plotHalf = 7;
  const pegPositions = [
    [-plotHalf, 0, -plotHalf], [plotHalf, 0, -plotHalf],
    [plotHalf, 0, plotHalf], [-plotHalf, 0, plotHalf]
  ];
  pegPositions.forEach(([x, , z]) => {
    const peg = new THREE.Mesh(pegGeo, pegMat);
    peg.position.set(x, 0.25, z);
    peg.castShadow = true;
    root.add(peg);
  });

  // Rope lines between pegs
  const ropeMat = new THREE.LineBasicMaterial({ color: 0xf2f2f2, transparent: true, opacity: 0.55 });
  for (let i = 0; i < 4; i++) {
    const a = pegPositions[i];
    const b = pegPositions[(i + 1) % 4];
    const geo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(a[0], 0.45, a[2]),
      new THREE.Vector3(b[0], 0.45, b[2])
    ]);
    root.add(new THREE.Line(geo, ropeMat));
  }

  // ========================================================================
  // SIGNBOARD (PLACEHOLDER — canvas texture, Archivo Black)
  // ========================================================================
  const signGroup = new THREE.Group();
  signGroup.position.set(-6.5, 0, -4.5);
  signGroup.rotation.y = 0.35;

  const signW = 6.4, signH = 2.6;
  const signCanvas = makeCanvasTexture((ctx, w, h) => {
    // Dark industrial board
    ctx.fillStyle = '#17181a';
    ctx.fillRect(0, 0, w, h);

    // Hazard stripe top
    ctx.fillStyle = '#F2B705';
    for (let x = -h; x < w + h; x += 36) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 18, 0);
      ctx.lineTo(x + 18 + 24, 24);
      ctx.lineTo(x + 24, 24);
      ctx.closePath();
      ctx.fill();
    }

    // Border
    ctx.strokeStyle = '#B93815';
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 34, w - 20, h - 44);

    // Title
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 64px "Archivo Black", Arial, sans-serif';
    ctx.fillText('JAI MATA DI', w / 2, h * 0.34);
    ctx.fillStyle = '#F2B705';
    ctx.font = '900 48px "Archivo Black", Arial, sans-serif';
    ctx.fillText('BUILDING MATERIAL SUPPLIER', w / 2, h * 0.53);

    // Hindi subtitle
    ctx.fillStyle = '#E4E6E8';
    ctx.font = '600 28px "Noto Sans Devanagari", Arial, sans-serif';
    ctx.fillText('ईंट · बालू · गिट्टी — सीधे भट्ठे और क्रशर से', w / 2, h * 0.70);

    // Bottom strip
    ctx.fillStyle = '#B93815';
    ctx.fillRect(0, h - 44, w, 44);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 22px "JetBrains Mono", monospace';
    ctx.fillText('EST. 2000 · BARHI, HAZARIBAGH · 8292624319', w / 2, h - 22);
  }, 1024, 512);

  const signTex = new THREE.CanvasTexture(signCanvas);
  signTex.colorSpace = THREE.SRGBColorSpace;
  signTex.anisotropy = 8;

  const signMat = new THREE.MeshStandardMaterial({
    map: signTex, roughness: 0.55, metalness: 0.15, emissive: 0x1a1a1a, emissiveIntensity: 0.1
  });
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(signW, signH, 0.12), signMat);
  signBoard.position.y = 2.4;
  signBoard.castShadow = true;
  signGroup.add(signBoard);

  // Posts
  const postMat = new THREE.MeshStandardMaterial({ color: 0x2a2c2f, roughness: 0.5, metalness: 0.7 });
  [-signW * 0.35, signW * 0.35].forEach((x) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.4, 10), postMat);
    post.position.set(x, 1.2, 0);
    post.castShadow = true;
    signGroup.add(post);
  });

  root.add(signGroup);
  window.__JMD_3D_REGISTER_PLACEHOLDER__?.('signboard_glb (canvas placeholder)');

  // ========================================================================
  // TIPPER TRUCK (PLACEHOLDER — procedural rig)
  // ========================================================================
  const truck = new THREE.Group();
  truck.name = 'tipper_truck';
  truck.position.set(-22, 0, 6);   // starts off-screen left
  truck.rotation.y = -Math.PI / 2; // faces +X toward camera origin

  const paintMat = new THREE.MeshStandardMaterial({ color: 0xB93815, roughness: 0.42, metalness: 0.35 });
  const darkMat  = new THREE.MeshStandardMaterial({ color: 0x1c1e21, roughness: 0.6, metalness: 0.5 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x1a2630, roughness: 0.1, metalness: 0.6, transparent: true, opacity: 0.75 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x6d7177, roughness: 0.35, metalness: 0.85 });
  const rubberMat = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.95, metalness: 0.05 });

  // Chassis
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.35, 1.9), darkMat);
  chassis.position.y = 1.0;
  chassis.castShadow = true;
  truck.add(chassis);

  // Cab
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.7, 2.0), paintMat);
  cab.position.set(2.2, 1.85, 0);
  cab.castShadow = true;
  truck.add(cab);

  // Cab windshield
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.85, 1.7), glassMat);
  windshield.position.set(3.16, 2.15, 0);
  truck.add(windshield);

  // Cab side windows
  const sideWinL = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.7, 0.05), glassMat);
  sideWinL.position.set(2.3, 2.15, 1.01);
  truck.add(sideWinL);
  const sideWinR = sideWinL.clone();
  sideWinR.position.z = -1.01;
  truck.add(sideWinR);

  // Headlights (emissive + point lights)
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfff4d6, emissive: 0xffe9a8, emissiveIntensity: 1.6, roughness: 0.2
  });
  const headL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.35), headMat);
  headL.position.set(3.18, 1.2, 0.7);
  truck.add(headL);
  const headR = headL.clone();
  headR.position.z = -0.7;
  truck.add(headR);

  const headSpotL = new THREE.SpotLight(0xffe9a8, 25, 30, Math.PI / 6, 0.45, 1.4);
  headSpotL.position.set(3.2, 1.2, 0.7);
  headSpotL.target.position.set(14, 0.2, 0.7);
  truck.add(headSpotL, headSpotL.target);
  const headSpotR = headSpotL.clone();
  headSpotR.position.z = -0.7;
  headSpotR.target = headSpotL.target.clone();
  headSpotR.target.position.z = -0.7;
  truck.add(headSpotR, headSpotR.target);

  // Tipper bed
  const bedGroup = new THREE.Group();
  bedGroup.position.set(-1.6, 1.35, 0);

  const bedFloor = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.16, 1.9), steelMat);
  bedFloor.position.y = 0.08;
  bedFloor.castShadow = true;
  bedGroup.add(bedFloor);

  const bedSideH = 0.95;
  const bedWallGeo = new THREE.BoxGeometry(4.2, bedSideH, 0.08);
  const wallL = new THREE.Mesh(bedWallGeo, steelMat);
  wallL.position.set(0, 0.16 + bedSideH / 2, 0.91);
  wallL.castShadow = true;
  bedGroup.add(wallL);
  const wallR = wallL.clone();
  wallR.position.z = -0.91;
  bedGroup.add(wallR);

  const bedBack = new THREE.Mesh(new THREE.BoxGeometry(0.08, bedSideH, 1.9), steelMat);
  bedBack.position.set(-2.06, 0.16 + bedSideH / 2, 0);
  bedBack.castShadow = true;
  bedGroup.add(bedBack);

  const bedFront = bedBack.clone();
  bedFront.position.x = 2.06;
  bedGroup.add(bedFront);

  truck.add(bedGroup);

  // Wheels (6): front pair steer, all rotate
  const wheelGeo = new THREE.CylinderGeometry(0.55, 0.55, 0.36, 20);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheels = [];
  const wheelOffsets = [
    { x: 2.2, z:  0.95, steer: true  },
    { x: 2.2, z: -0.95, steer: true  },
    { x: -1.2, z:  0.95, steer: false },
    { x: -1.2, z: -0.95, steer: false },
    { x: -2.4, z:  0.95, steer: false },
    { x: -2.4, z: -0.95, steer: false }
  ];
  wheelOffsets.forEach((o) => {
    const pivot = new THREE.Group();
    pivot.position.set(o.x, 0.58, o.z);
    const wheel = new THREE.Mesh(wheelGeo, rubberMat);
    wheel.castShadow = true;
    pivot.add(wheel);
    // Hub cap
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.38, 12), steelMat);
    hub.rotation.z = Math.PI / 2;
    wheel.add(hub);
    truck.add(pivot);
    wheels.push({ pivot, wheel, steer: o.steer, baseX: o.x, baseZ: o.z });
  });

  // Dust particle system (simple sprite points)
  const dustCanvas = makeCanvasTexture((ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(210,180,130,0.85)');
    g.addColorStop(0.5, 'rgba(190,160,110,0.35)');
    g.addColorStop(1, 'rgba(190,160,110,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }, 128, 128);
  const dustTex = new THREE.CanvasTexture(dustCanvas);
  const dustCount = 40;
  const dustGeo = new THREE.BufferGeometry();
  const dustPos = new Float32Array(dustCount * 3);
  const dustLife = new Float32Array(dustCount);
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    map: dustTex, size: 1.2, transparent: true, opacity: 0.55,
    depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  dust.frustumCulled = false;
  truck.add(dust);
  for (let i = 0; i < dustCount; i++) dustLife[i] = Math.random() * 2;

  root.add(truck);
  window.__JMD_3D_REGISTER_PLACEHOLDER__?.('tipper_truck_glb (procedural placeholder)');

  // ========================================================================
  // AUDIO (PLACEHOLDER: silent, muted by default per brief)
  // ========================================================================
  const audio = {
    enabled: false,
    idle: null,
    horn: null,
    tryPlayIdle() { /* Phase D: wire real OGG */ },
    stopIdle() { /* Phase D */ }
  };
  window.__JMD_3D_REGISTER_PLACEHOLDER__?.('truck_idle.ogg / truck_horn.ogg (silent placeholder)');

  // ========================================================================
  // ANIMATION STATE
  // ========================================================================
  const state = {
    t: 0,
    driveDuration: 4.5,
    targetX: 2.5,        // final resting X (truck parked by signboard)
    startX: -22,
    arrived: false,
    hornFired: false
  };

  // Camera look-at drift: gentle pan toward the truck while it arrives
  const camTarget = new THREE.Vector3(0, 1.5, 0);

  core.onUpdate((dt) => {
    state.t += dt;

    // --- Drive-in ---
    const driveT = clamp(state.t / state.driveDuration, 0, 1);
    const eased = smoothstep(0, 1, driveT);
    const x = lerp(state.startX, state.targetX, eased);
    truck.position.x = x;

    const speed = driveT < 1 ? (1 - driveT) : 0; // decelerating

    // --- Wheel rotation + steer ---
    wheels.forEach((w) => {
      w.wheel.rotation.z -= (speed * 14 + 0.2) * dt * (driveT < 1 ? 1 : 0);
      if (w.steer && driveT < 0.85) {
        w.pivot.rotation.y = Math.sin(state.t * 1.8) * 0.18 * (1 - driveT);
      } else if (w.steer) {
        w.pivot.rotation.y = lerp(w.pivot.rotation.y, 0, 0.08);
      }
    });

    // --- Suspension bob ---
    const bob = Math.sin(state.t * 9) * 0.025 * (speed + 0.05);
    truck.position.y = bob;
    truck.rotation.z = Math.sin(state.t * 7) * 0.012 * (speed + 0.05);

    // --- Dust trail (only while moving) ---
    if (driveT < 1 && speed > 0.05) {
      const pos = dustGeo.attributes.position;
      for (let i = 0; i < dustCount; i++) {
        dustLife[i] -= dt;
        if (dustLife[i] <= 0) {
          // respawn near rear wheels, in truck-local space
          dustLife[i] = 0.8 + Math.random() * 1.2;
          pos.setXYZ(
            i,
            -2.6 + (Math.random() - 0.5) * 0.8,
            0.4 + Math.random() * 0.6,
            (Math.random() - 0.5) * 2.2
          );
        } else {
          // drift up + backward
          const curY = pos.getY(i);
          pos.setY(i, curY + dt * 0.35);
          pos.setX(i, pos.getX(i) - dt * 0.6);
        }
      }
      pos.needsUpdate = true;
    } else {
      // fade dust out
      dustMat.opacity = Math.max(0, dustMat.opacity - dt * 0.4);
    }

    // --- Headlights always on (subtle) ---
    headSpotL.intensity = 25 + Math.sin(state.t * 2) * 1.5;
    headSpotR.intensity = headSpotL.intensity;

    // --- Arrival event ---
    if (!state.arrived && driveT >= 1) {
      state.arrived = true;
      dustMat.opacity = 0;
      // Camera gently settles
    }

    // --- Camera subtle breathing pan ---
    camera.lookAt(
      camTarget.x + Math.sin(state.t * 0.25) * 0.4,
      camTarget.y,
      camTarget.z
    );
  });

  // ========================================================================
  // PUBLIC API (for Phase B to drive unloading)
  // ========================================================================
  return {
    root, truck, bedGroup, wheels, signGroup, ground,
    audio, state,
    setArrivedImmediately() {
      state.t = state.driveDuration;
      truck.position.x = state.targetX;
    },
    reset() {
      state.t = 0; state.arrived = false;
      truck.position.x = state.startX;
      dustMat.opacity = 0.55;
    },
    dispose() {
      root.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        const mats = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
        mats.forEach((m) => {
          if (m.map && m.map.dispose) m.map.dispose();
          if (m.dispose) m.dispose();
        });
      });
      scene.remove(root);
    }
  };
}