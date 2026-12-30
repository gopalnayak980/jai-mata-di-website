/* Jai Mata Di - 3D hero scene. Needs THREE (r160, three.min.js) loaded first.
   Use: const scene3d = JMD3D(canvasElement);
        scene3d.setView('ghar' | 'eent' | 'balu' | 'gitti' | 'gaadi'); scene3d.replay(); */
window.JMD3D = function (canvas) {
  if (!window.THREE) return null;
  const ctx = { cv: canvas, state: { view: 'ghar' }, dead: false };
  try {
  (function () {
    const T = window.THREE;
    const renderer = new T.WebGLRenderer({ canvas: this.cv, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    this.renderer = renderer;
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(36, 1, 0.1, 200);
    scene.add(new T.HemisphereLight(0xbfd0ff, 0x6a4a30, 1.5));
    const sun = new T.DirectionalLight(0xffc98a, 2.6);
    sun.position.set(12, 14, 8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const s = sun.shadow.camera;
    s.left = -16; s.right = 16; s.top = 16; s.bottom = -16;
    scene.add(sun);
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const mat = (color, extra) => new T.MeshStandardMaterial(Object.assign({ color, roughness: 0.92 }, extra));
    const add = (mesh) => { mesh.castShadow = true; mesh.receiveShadow = true; scene.add(mesh); return mesh; };
    add(new T.Mesh(new T.CylinderGeometry(13, 13.4, 0.5, 72), mat(0x7a5c42))).position.y = -0.25;

    // bricks of the house, one instance each
    const list = [];
    const BW = 0.62, BH = 0.26;
    const wall = (length, place, rot, holes) => {
      for (let row = 0; row < 11; row++) {
        const y = row * BH + BH / 2;
        let parts = [[-length / 2, length / 2]];
        holes.filter((h) => y > h[2] && y < h[3]).forEach((h) => {
          parts = parts.reduce((out, q) => out.concat([[q[0], Math.min(q[1], h[0] - h[1])], [Math.max(q[0], h[0] + h[1]), q[1]]].filter((r) => r[1] - r[0] > 0.08)), []);
        });
        const first = -length / 2 + (row % 2 ? BW / 2 : BW);
        parts.forEach((q) => {
          const cuts = [q[0]];
          for (let j = first; j < q[1] - 0.08; j += BW) if (j > q[0] + 0.08) cuts.push(j);
          cuts.push(q[1]);
          for (let i = 1; i < cuts.length; i++) {
            const u = (cuts[i - 1] + cuts[i]) / 2;
            const p = place(u);
            list.push({ x: p[0], y, z: p[1], rot, row, sx: (cuts[i] - cuts[i - 1] - 0.04) / (BW - 0.04) });
          }
        });
      }
    };
    wall(6.52, (u) => [u, 2], 0, [[0, 0.65, 0, 2], [-2, 0.55, 0.8, 1.9], [2, 0.55, 0.8, 1.9]]);
    wall(6.52, (u) => [u, -2], 0, [[-1.6, 0.6, 0.8, 1.9], [1.6, 0.6, 0.8, 1.9]]);
    wall(3.7, (u) => [-3.1, u], Math.PI / 2, [[0, 0.65, 0.8, 1.9]]);
    wall(3.7, (u) => [3.1, u], Math.PI / 2, [[0, 0.65, 0.8, 1.9]]);
    list.sort((a, b) => a.row - b.row);
    const brickGeo = new T.BoxGeometry(BW - 0.04, BH - 0.035, 0.32);
    const bricks = add(new T.InstancedMesh(brickGeo, mat(0xffffff), list.length));
    const tint = new T.Color();
    list.forEach((b, i) => bricks.setColorAt(i, tint.setHSL(0.035 + rnd() * 0.02, 0.62, 0.36 + rnd() * 0.12)));

    const box = (w, h, d, color, x, y, z) => { const m = add(new T.Mesh(new T.BoxGeometry(w, h, d), mat(color))); m.position.set(x, y, z); return m; };
    box(6.8, 0.12, 4.6, 0x9b9690, 0, 0.0, 0);
    const finish = [];
    const later = (m) => { finish.push({ m, y: m.position.y }); return m; };
    later(box(6.9, 0.28, 4.7, 0xcfc8bd, 0, 3.0, 0));
    later(box(6.9, 0.45, 0.18, 0xe8ddcb, 0, 3.36, 2.26));
    later(box(6.9, 0.45, 0.18, 0xe8ddcb, 0, 3.36, -2.26));
    later(box(0.18, 0.45, 4.34, 0xe8ddcb, -3.36, 3.36, 0));
    later(box(0.18, 0.45, 4.34, 0xe8ddcb, 3.36, 3.36, 0));
    later(box(1.2, 1.95, 0.12, 0x5a3520, 0, 0.98, 2.0));
    [-2, 2].forEach((x) => {
      const w = later(box(1.05, 1.05, 0.1, 0xffc766, x, 1.35, 1.98));
      w.material.emissive.set(0xd88a22);
    });

    // sand heap
    const sandGeo = new T.ConeGeometry(2.1, 1.7, 64, 20);
    const pos = sandGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const k = Math.sin(pos.getX(i) * 7.3) * Math.cos(pos.getZ(i) * 6.1) * 0.06;
      if (pos.getY(i) > -0.8) pos.setY(i, pos.getY(i) + k);
    }
    sandGeo.computeVertexNormals();
    add(new T.Mesh(sandGeo, mat(0xd2a75f, { roughness: 1 }))).position.set(-6.4, 0.85, 2.6);
    const grains = add(new T.InstancedMesh(new T.IcosahedronGeometry(0.05, 0), mat(0xdfba75), 500));
    const o = new T.Object3D();
    for (let i = 0; i < 500; i++) {
      const a = rnd() * 6.283, r = 1.7 + rnd() * 1.1;
      o.position.set(-6.4 + Math.cos(a) * r, 0.03, 2.6 + Math.sin(a) * r);
      o.updateMatrix(); grains.setMatrixAt(i, o.matrix);
    }

    // stone chips heap
    const stones = add(new T.InstancedMesh(new T.DodecahedronGeometry(0.2, 0), mat(0xffffff, { flatShading: true }), 420));
    for (let i = 0; i < 420; i++) {
      const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 1.9;
      o.position.set(6.4 + Math.cos(a) * r, 0.12 + rnd() * (1.9 - r) * 0.75, 2.4 + Math.sin(a) * r);
      o.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
      o.scale.setScalar(0.6 + rnd() * 0.7);
      o.updateMatrix(); stones.setMatrixAt(i, o.matrix);
      stones.setColorAt(i, tint.setHSL(0.6, 0.06, 0.32 + rnd() * 0.3));
    }

    // spare brick stack
    for (let y = 0; y < 5; y++) for (let x = 0; x < 4; x++) for (let z = 0; z < 2; z++) {
      box(0.6, 0.24, 0.32, y % 2 ? 0xa8442a : 0xbd5535, -5.8 + x * 0.64, 0.13 + y * 0.26, -3.4 + z * 0.36);
    }

    // tractor and loaded trolley
    const rig = new T.Group();
    scene.add(rig);
    const wheels = [];
    const part = (geo, color, x, y, z, parent) => {
      const m = new T.Mesh(geo, mat(color));
      m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; (parent || rig).add(m); return m;
    };
    const slabPart = (w, h, d, color, x, y, z) => part(new T.BoxGeometry(w, h, d), color, x, y, z);
    const wheel = (r, width, x, z) => {
      const g = new T.Group();
      g.position.set(x, r, z); rig.add(g);
      part(new T.CylinderGeometry(r, r, width, 28), 0x1c1c1e, 0, 0, 0, g).rotation.x = Math.PI / 2;
      part(new T.CylinderGeometry(r * 0.52, r * 0.52, width + 0.04, 20), 0xd9d4c7, 0, 0, 0, g).rotation.x = Math.PI / 2;
      part(new T.BoxGeometry(r * 0.9, r * 0.16, width + 0.08), 0x8a2a18, 0, 0, 0, g);
      wheels.push({ g, r });
    };
    slabPart(1.15, 0.55, 0.7, 0xc4331c, 2.55, 0.95, 0);
    slabPart(0.1, 0.45, 0.6, 0x222226, 3.17, 0.95, 0);
    slabPart(1.0, 0.35, 0.85, 0x2c2c30, 1.55, 0.75, 0);
    slabPart(0.35, 0.5, 0.45, 0x2c2c30, 1.35, 1.17, 0);
    part(new T.CylinderGeometry(0.06, 0.06, 0.9, 10), 0x333338, 2.35, 1.65, 0.22);
    [-0.52, 0.52].forEach((z) => {
      slabPart(0.9, 0.12, 0.28, 0xc4331c, 1.45, 1.37, z * 1.25);
      slabPart(0.07, 1.25, 0.07, 0x333338, 1.05, 1.85, z);
    });
    slabPart(1.25, 0.1, 1.25, 0xf2b705, 1.35, 2.5, 0);
    wheel(0.66, 0.3, 1.45, 0.66); wheel(0.66, 0.3, 1.45, -0.66);
    wheel(0.36, 0.2, 2.8, 0.52); wheel(0.36, 0.2, 2.8, -0.52);
    slabPart(1.0, 0.12, 0.12, 0x333338, 0.5, 0.7, 0);
    slabPart(2.9, 0.14, 1.5, 0x2f5d8a, -1.4, 0.82, 0);
    [-0.75, 0.75].forEach((z) => slabPart(2.9, 0.55, 0.09, 0x3b74a8, -1.4, 1.16, z));
    [-2.85, 0.05].forEach((x) => slabPart(0.09, 0.55, 1.5, 0x3b74a8, x, 1.16, 0));
    for (let y = 0; y < 3; y++) for (let i = 0; i < 5; i++) for (let k = 0; k < 3; k++) {
      slabPart(0.5, 0.2, 0.4, (i + k + y) % 2 ? 0xa8442a : 0xbd5535, -2.5 + i * 0.54, 1.0 + y * 0.22 + 0.12, -0.45 + k * 0.45);
    }
    wheel(0.46, 0.24, -1.9, 0.86); wheel(0.46, 0.24, -1.9, -0.86);
    rig.position.set(-9, 0, 6.3);
    let lastX = -9;

    const views = {
      ghar: { t: [0, 1.4, 0], d: 23, h: 8.8 },
      eent: { t: [-4.8, 0.8, -3.2], d: 8, h: 3.5 },
      balu: { t: [-6.4, 0.8, 2.6], d: 9, h: 4 },
      gitti: { t: [6.4, 0.8, 2.4], d: 9, h: 4 },
      gaadi: { t: [0, 0.9, 6.3], d: 11, h: 3.5 }
    };
    const target = new T.Vector3(0, 1.4, 0);
    const goal = new T.Vector3();
    let dist = 30, height = 12;
    this.angle = 0.45;
    this.start = performance.now();
    const still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ease = (p) => 1 - Math.pow(1 - p, 3);
    const clamp = (v) => Math.max(0, Math.min(1, v));
    const frame = (now) => {
      if (this.dead) return;
      if (this.offscreen) { this.raf = requestAnimationFrame(frame); return; }
      const w = this.cv.clientWidth, h = this.cv.clientHeight;
      if (this.w !== w || this.h !== h) {
        this.w = w; this.h = h;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
      }
      const t = still ? 100 : (now - this.start) / 1000;
      list.forEach((b, i) => {
        const p = clamp((t - (i / list.length) * 5) / 0.5);
        o.position.set(b.x, b.y + (1 - ease(p)) * 4, b.z);
        o.rotation.set(0, b.rot, 0);
        if (p > 0) o.scale.set(b.sx, 1, 1); else o.scale.setScalar(0.0001);
        o.updateMatrix(); bricks.setMatrixAt(i, o.matrix);
      });
      bricks.instanceMatrix.needsUpdate = true;
      finish.forEach((f, i) => {
        const p = clamp((t - 5.3 - i * 0.18) / 0.7);
        f.m.visible = p > 0;
        f.m.position.y = f.y + (1 - ease(p)) * 3;
      });
      const drive = clamp(t / 6);
      rig.position.x = -9 + 9.4 * (1 - Math.pow(1 - drive, 2));
      wheels.forEach((wh) => { wh.g.rotation.z -= (rig.position.x - lastX) / wh.r; });
      lastX = rig.position.x;
      const v = views[this.state.view];
      const narrow = Math.max(1, 1.25 / camera.aspect);
      goal.set(v.t[0], v.t[1], v.t[2]);
      target.lerp(goal, 0.06);
      dist += (v.d * narrow - dist) * 0.06;
      height += (v.h * narrow - height) * 0.06;
      if (!this.dragging && !still) this.angle += 0.0015;
      const a = this.state.view === 'ghar' ? this.angle : Math.atan2(v.t[0], v.t[2]) + Math.sin(this.angle * 3) * 0.3;
      camera.position.set(target.x + Math.sin(a) * dist, target.y + height, target.z + Math.cos(a) * dist);
      camera.lookAt(target);
      // frame the model; adjust these offsets to suit the canvas size
      camera.setViewOffset(w, h, 0, 0, w, h);
      renderer.render(scene, camera);
      this.raf = requestAnimationFrame(frame);
    };
    this.raf = requestAnimationFrame(frame);
  
  }).call(ctx);
  } catch (err) { return null; } // no WebGL: keep the photo
  if (window.IntersectionObserver) new IntersectionObserver((en) => { ctx.offscreen = !en[0].isIntersecting; }).observe(canvas);
  canvas.addEventListener('pointerdown', (e) => { ctx.dragging = true; ctx.lastX = e.clientX; });
  canvas.addEventListener('pointermove', (e) => {
    if (!ctx.dragging) return;
    ctx.angle -= (e.clientX - ctx.lastX) * 0.008;
    ctx.lastX = e.clientX;
  });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((n) => canvas.addEventListener(n, () => { ctx.dragging = false; }));
  return {
    setView: (v) => { ctx.state.view = v; },
    replay: () => { ctx.start = performance.now(); ctx.state.view = 'ghar'; }
  };
};