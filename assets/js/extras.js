// Day/night, rain, drive-the-truck, delivery game, minimap, drone tour, material tags and sound.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { YARD, YARD_SOLIDS, SITES, buildJCB, heap, materialLooks } from './yard.js';

const MATERIALS = [
  { key: 'etta', name: 'Eet (Red Clay Bricks)', at: [-17.2, 2.2, 2.5], text: 'Bhatte ki pakki laal eet. Deewar, boundary aur chinai ke liye.' },
  { key: 'balu', name: 'Balu (River Sand)', at: [-17, 2.4, 8], text: 'Chhani hui nadi ki balu. Plaster, jodai aur dhalai ke liye.' },
  { key: 'gitti', name: 'Gitti (Stone Chips)', at: [-17, 2.2, 13.5], text: '10mm, 20mm aur 40mm. Neev, column aur chhat ki dhalai ke liye.' }
];

export function buildExtras({ scene, camera, truck, wheels, city, canvas, bed, tipper }) {
  let mode = null;           // null | 'drive' | 'drone'
  let time = null;           // null | 'day' | 'night'
  let raining = false;
  let speed = 0, heading = 0, droneT = 0;
  const keys = new Set();

  const el = (tag, cls, html, parent = document.body) => {
    const n = document.createElement(tag);
    n.className = cls;
    if (html) n.innerHTML = html;
    parent.append(n);
    return n;
  };
  const dock = el('div', 'jx-dock');
  const button = (label, title, fn) => { const b = el('button', '', label, dock); b.type = 'button'; b.title = title; b.addEventListener('click', () => { fn(b); b.blur(); }); return b; };
  const hint = el('div', 'jx-hint');
  const pad = el('div', 'jx-pad', '<button data-k="left" aria-label="Left">◀</button><button data-k="right" aria-label="Right">▶</button><span></span><button data-k="horn" aria-label="Horn">📯</button><button data-k="down" aria-label="Reverse">▼</button><button data-k="up" aria-label="Accelerate">▲</button>');
  const card = el('div', 'jx-card');

  // ---------- sound (made in the browser, no audio files) ----------
  let audio = null, engine, engineGain, rainGain, master;
  let soundOn = false;
  const initAudio = () => {
    audio = new (window.AudioContext || window.webkitAudioContext)();
    master = audio.createGain();
    master.connect(audio.destination);
    const buf = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const noise = (freq, type, vol) => {
      const src = audio.createBufferSource(); src.buffer = buf; src.loop = true;
      const f = audio.createBiquadFilter(); f.type = type; f.frequency.value = freq;
      const g = audio.createGain(); g.gain.value = vol;
      src.connect(f).connect(g).connect(master); src.start();
      return g;
    };
    noise(320, 'lowpass', 0.09);                 // city hum
    rainGain = noise(1800, 'highpass', 0);
    engine = audio.createOscillator(); engine.type = 'sawtooth'; engine.frequency.value = 45;
    const low = audio.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 220;
    engineGain = audio.createGain(); engineGain.gain.value = 0;
    engine.connect(low).connect(engineGain).connect(master); engine.start();
  };
  const horn = () => {
    if (!soundOn) return;
    [311, 392].forEach((f) => {
      const o = audio.createOscillator(), g = audio.createGain();
      o.type = 'square'; o.frequency.value = f;
      g.gain.setValueAtTime(0.09, audio.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.7);
      o.connect(g).connect(master); o.start(); o.stop(audio.currentTime + 0.7);
    });
  };

  // ---------- rain and clouds ----------
  const DROPS = innerWidth <= 900 ? 900 : 2200;
  const rp = new Float32Array(DROPS * 6);
  const drops = Array.from({ length: DROPS }, () => [(Math.random() - 0.5) * 90, Math.random() * 40, (Math.random() - 0.5) * 90]);
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rp, 3));
  const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0xbfd6ff, transparent: true, opacity: 0.55 }));
  rain.frustumCulled = false;
  rain.visible = false;
  scene.add(rain);
  const clouds = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0x8d94a6, roughness: 1, transparent: true, opacity: 0.85 });
  for (let i = 0; i < 18; i++) {
    const c = new THREE.Group();
    for (let j = 0; j < 5; j++) {
      const s = new THREE.Mesh(new THREE.IcosahedronGeometry(4 + Math.random() * 3, 1), cloudMat);
      s.position.set(j * 4.5 - 9, Math.random() * 1.5, Math.random() * 3);
      s.scale.y = 0.45;
      c.add(s);
    }
    c.position.set(Math.random() * 280 - 140, 48 + Math.random() * 10, Math.random() * 180 - 120);
    clouds.add(c);
  }
  clouds.visible = false;
  scene.add(clouds);

  // ---------- delivery game ----------
  // phases: load (JCB fills the truck) -> route (show where to go) -> drive -> unload -> done
  let job = null, site = -1, delivered = 0;
  const focus = new THREE.Vector3();
  const looks = materialLooks();
  const cargo = new THREE.Group();
  cargo.position.y = 0.16;
  bed.add(cargo);
  const loadCargo = (key) => {
    cargo.clear();
    if (key === 'etta') {
      const g = new THREE.BoxGeometry(0.5, 0.22, 0.3);
      for (let y = 0; y < 3; y++) for (let x = -1.85; x <= 1.9; x += 0.54) for (let z = -0.8; z <= 0.8; z += 0.34) {
        const b = new THREE.Mesh(g, looks.etta); b.position.set(x, 0.12 + y * 0.24, z); cargo.add(b);
      }
    } else {
      const h = heap(looks[key], 1, 1); h.scale.set(2.15, 1.05, 0.98); cargo.add(h);
    }
  };
  const fill = (part) => {
    if (job.m.key === 'etta') cargo.children.forEach((b, i) => { b.visible = i < part * cargo.children.length; });
    else if (cargo.children[0]) { cargo.children[0].visible = part > 0; cargo.children[0].scale.y = 1.05 * part; }
  };
  const { jcb, soil, pose, wheels: jcbWheels } = buildJCB();
  scene.add(jcb);
  const park = () => { jcb.position.set(-69, 0, 52); jcb.rotation.y = 0.4; pose(0.1, 0.3); soil.clear(); };
  park();
  const brickBit = new THREE.BoxGeometry(0.22, 0.14, 0.2), stoneBit = new THREE.DodecahedronGeometry(0.12);
  const bits = Array.from({ length: 70 }, () => { const b = new THREE.Mesh(brickBit, looks.etta); b.visible = false; scene.add(b); return b; });
  const chunk = () => {
    soil.clear();
    for (let i = 0; i < 26; i++) {
      const b = new THREE.Mesh(job.m.key === 'etta' ? brickBit : stoneBit, looks[job.m.key]);
      b.position.set(0.15 + Math.random() * 0.7, -0.22 + Math.random() * 0.3, Math.random() * 2 - 1);
      b.rotation.set(Math.random(), Math.random(), Math.random());
      soil.add(b);
    }
  };
  // one bucket cycle: [time, z from truck, heading, arm lift, bucket curl]
  const toHeap = -Math.PI / 2, toTruck = Math.PI / 2;
  const CYCLE = [
    [0, 12, toHeap, 0.05, 0], [0.9, 14.6, toHeap, -0.02, 0], [1.4, 15.2, toHeap, 0.12, 0.6], [2.3, 10, toHeap, 0.3, 0.6],
    [3.3, 8.5, toTruck, 0.6, 0.6], [4.4, 4.4, toTruck, 0.95, 0.5], [5.1, 4.3, toTruck, 0.95, -0.9], [6, 4.4, toTruck, 0.95, -0.9],
    [6.8, 8, toTruck, 0.3, 0], [7.8, 12, toHeap, 0.05, 0]
  ];
  const LOADS = 3, PERIOD = 7.8, INTRO = 3.2;
  const beam = new THREE.Group();
  const glow = new THREE.MeshBasicMaterial({ color: 0xffc83d, transparent: true, opacity: 0.3, depthWrite: false, fog: false, side: THREE.DoubleSide });
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 36, 24, 1, true), glow);
  pillar.position.y = 18;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(4, 0.25, 8, 40), new THREE.MeshBasicMaterial({ color: 0xffc83d }));
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.3;
  beam.add(pillar, ring);
  const arrow = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape([[2, 0], [0, 1.3], [0, 0.5], [-1.7, 0.5], [-1.7, -0.5], [0, -0.5], [0, -1.3]].map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.3, bevelEnabled: false }).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffc83d }));
  const route = new THREE.Group();
  const paint = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.75, fog: false });
  const dropped = new THREE.Group();
  beam.visible = arrow.visible = false;
  scene.add(beam, arrow, route, dropped);

  const plan = (x0, x, z) => {
    const Z = 24.5;
    if (z === Z) return [[x0, Z], [x, Z]];
    if (city.roads.northSouth.includes(x)) return [[x0, Z], [x, Z], [x, z]];
    const r = city.roads.northSouth.reduce((best, n) => (Math.abs(n - x) < Math.abs(best - x) ? n : best));
    return [[x0, Z], [r, Z], [r, z], [x, z]];
  };
  const drawRoute = (pts) => {
    route.clear();
    pts.slice(1).forEach(([x, z], i) => {
      const [px, pz] = pts[i], len = Math.hypot(x - px, z - pz);
      const m = new THREE.Mesh(new THREE.BoxGeometry(len + 1.4, 0.06, 1.4), paint);
      m.position.set((x + px) / 2, 0.12, (z + pz) / 2);
      m.rotation.y = Math.atan2(pz - z, x - px);
      route.add(m);
    });
  };
  const endJob = () => {
    [scene.fog.near, scene.fog.far] = scene.userData.fog;
    job = null;
    beam.visible = arrow.visible = false;
    route.clear(); cargo.clear(); dropped.clear(); tipper.rotation.z = 0;
    bits.forEach((b) => { b.visible = false; });
    park();
  };
  const say = (html) => { hint.innerHTML = html; };
  const pickMaterial = () => {
    if (mode) setMode(null);
    card.innerHTML = `<button class="x" aria-label="Band karein">✕</button><h4>🎯 Delivery</h4><p>Yard mein JCB maal load karegi, phir aap site tak pahunchayein. Kya le jana hai?</p>${MATERIALS.map((m) => `<button class="calc" data-m="${m.key}">${m.name}</button>`).join('')}`;
    card.classList.add('open');
    card.querySelector('.x').onclick = () => card.classList.remove('open');
    card.querySelectorAll('[data-m]').forEach((b) => { b.onclick = () => startJob(MATERIALS.find((m) => m.key === b.dataset.m)); });
  };
  const startJob = (m) => {
    setMode('job');
    site = (site + 1 + Math.floor(Math.random() * (SITES.length - 1))) % SITES.length;
    const [name, x, z] = SITES[site];
    const px = YARD.pile[m.key];
    job = { m, name, x, z, px, phase: 'load', t: 0, time: 0, got: 0, camCut: true };
    truck.position.set(px + 1.35, 0, YARD.bayZ);
    truck.rotation.y = heading = 0;
    loadCargo(m.key);
    fill(0);
    bits.forEach((b) => { b.material = looks[m.key]; b.geometry = m.key === 'etta' ? brickBit : stoneBit; });
    skip.classList.add('open');
  };
  const showRoute = () => {
    job.phase = 'route'; job.t = 0; job.camCut = true;
    fill(1); soil.clear(); bits.forEach((b) => { b.visible = false; });
    park();
    job.points = plan(job.px + 1.35, job.x, job.z);
    drawRoute(job.points);
    beam.position.set(job.x, 0, job.z);
    beam.visible = true;
  };
  const startDrive = () => {
    skip.classList.remove('open');
    const [x0, z0] = job.points[0], [x1] = job.points[1];
    job.phase = 'drive';
    setDrive();
    truck.position.set(x0, 0, z0);
    heading = x1 >= x0 ? 0 : Math.PI;
    truck.rotation.y = heading;
    arrow.visible = true;
    camera.position.set(x0 - Math.cos(heading) * 17, 8.5, z0 + Math.sin(heading) * 17);
  };
  const skip = el('button', 'jx-skip', 'Aage badhein ⏭');
  skip.type = 'button';
  skip.onclick = () => { if (!job) return; if (job.phase === 'load') showRoute(); else if (job.phase === 'route') startDrive(); };
  const unload = () => {
    job.phase = 'unload'; job.t = 0; speed = 0; keys.clear();
    beam.visible = arrow.visible = false; route.clear();
    pad.classList.remove('open');
    const [, rx, rz, hx, hz] = SITES[site];
    const d = new THREE.Vector3(hx - rx, 0, hz - rz).normalize();
    truck.position.set(hx - d.x * 13.5, 0, hz - d.z * 13.5);
    heading = Math.atan2(d.z, -d.x);
    truck.rotation.y = heading;
    wheels.forEach((w) => { if (w.steer) w.pivot.rotation.y = 0; });
    const back = new THREE.Vector3(hx - d.x * 6.9, 0, hz - d.z * 6.9);
    job.d = d;
    const pile = heap(looks[job.m.key], 2.4, 1.7);
    pile.position.copy(back);
    dropped.add(pile);
    job.back = back;
    job.camCut = true;
  };
  const finish = () => {
    const { m, name, time } = job;
    job.phase = 'done';
    delivered++;
    horn();
    say('');
    card.innerHTML = `<button class="x" aria-label="Band karein">✕</button><h4>✅ Delivery ho gayi!</h4><p>${m.name}, ${name}. Samay: ${Math.round(time)} second. Ab tak ${delivered} delivery.</p>
      <a class="go" href="https://wa.me/918292624319?text=${encodeURIComponent('Namaste! Mujhe ' + m.name + ' apni site par chahiye. Rate batayein.')}" target="_blank" rel="noopener">WhatsApp par order karein</a>
      <button class="calc next">Agli delivery</button>`;
    card.classList.add('open');
    card.querySelector('.x').onclick = () => setMode(null);
    card.querySelector('.next').onclick = pickMaterial;
  };

  const eye = new THREE.Vector3(), aim = new THREE.Vector3(), seen = new THREE.Vector3();
  const film = (dt, from, to) => {
    const k = job.camCut ? 1 : Math.min(1, dt * 2.5);
    job.camCut = false;
    eye.copy(from);
    if (camera.aspect < 1) eye.sub(to).multiplyScalar(1.3).add(to); // tall phone screens see less width
    camera.position.lerp(eye, k);
    seen.lerp(aim.copy(to), k);
    camera.lookAt(seen);
    focus.copy(to).setY(0);
  };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const stepJob = (dt) => {
    // clear air for the overview, and no traffic driving through the truck while it tips
    scene.fog.near = job.phase === 'route' ? 900 : scene.userData.fog[0];
    scene.fog.far = job.phase === 'route' ? 2000 : scene.userData.fog[1];
    job.t += dt;
    if (job.phase === 'load') {
      const work = Math.max(0, job.t - INTRO);
      const n = Math.min(LOADS - 1, Math.floor(work / PERIOD)), u = work - n * PERIOD;
      let i = 0;
      while (i < CYCLE.length - 2 && u > CYCLE[i + 1][0]) i++;
      const a = CYCLE[i], b = CYCLE[i + 1];
      const k = THREE.MathUtils.smoothstep(u, a[0], b[0]);
      const at = (j) => a[j] + (b[j] - a[j]) * k;
      const z = YARD.bayZ + at(1);
      const moved = z - jcb.position.z;
      jcb.position.set(job.px, 0, z);
      jcb.rotation.y = at(2);
      pose(at(3), at(4));
      jcbWheels.forEach((w) => { w.g.rotation.z -= Math.abs(moved) / w.r; });
      if (u > 1.2 && u < 5 && !soil.children.length) chunk();
      const pouring = u > 4.8 && u < 6.1;
      if (u > 5.2 && soil.children.length) soil.clear();
      bits.forEach((bit, j) => {
        const f = (u - 4.8) * 1.6 - (j / bits.length) * 1.0;
        bit.visible = pouring && f > 0 && f < 1;
        if (bit.visible) bit.position.set(job.px + ((j * 37) % 23) / 12 - 1, 3.9 - f * f * 2, YARD.bayZ + 0.4 - f * 0.4 + ((j * 13) % 7) / 14);
      });
      fill((n + THREE.MathUtils.clamp((u - 5) / 1, 0, 1)) / LOADS);
      if (job.t < INTRO) {
        say('Jai Mata Di supply yard');
        film(dt, V(-94 + job.t * 6, 17, YARD.z1 + 6), V(-79, 1.5, YARD.z0 + 14));
      } else {
        say(`JCB ${job.m.name.split(' ')[0]} load kar rahi hai · ${n + 1} / ${LOADS}`);
        film(dt, V(job.px + 14, 8, YARD.bayZ - 5), V(job.px - 1, 1.8, YARD.bayZ + 9));
      }
      if (work > LOADS * PERIOD) showRoute();
    } else if (job.phase === 'route') {
      const mx = (job.px + job.x) / 2, mz = (24.5 + job.z) / 2;
      const span = Math.max(Math.abs(job.x - job.px), Math.abs(job.z - 24.5), 70);
      say(`Yahan pahunchana hai: <b>${job.name}</b> (neela raasta)`);
      film(dt, V(mx, span * 1.15 + 30, mz + span * 0.6), V(mx, 0, mz));
      if (job.t > 4.5) startDrive();
    } else if (job.phase === 'unload') {
      tipper.rotation.z = 0.72 * THREE.MathUtils.smoothstep(job.t, 0.3, 2);
      const gone = THREE.MathUtils.smoothstep(job.t, 1.4, 3.6);
      fill(1 - gone);
      dropped.children[0].scale.set(0.1 + gone * 0.9, gone + 0.01, 0.1 + gone * 0.9);
      if (job.t > 4) tipper.rotation.z = 0.72 * (1 - THREE.MathUtils.smoothstep(job.t, 4, 5.2));
      say('Maal utar raha hai…');
      const side = V(job.d.z * 15 - job.d.x * 6, 8, -job.d.x * 15 - job.d.z * 6);
      film(dt, job.back.clone().add(side), job.back.clone().setY(1.5));
      if (job.t > 5.4) finish();
    }
  };

  // ---------- minimap ----------
  const mini = el('canvas', 'jx-map');
  mini.width = mini.height = 360;
  const ctx = mini.getContext('2d');
  const sx = (x) => ((x + 270) / 540) * 360, sz = (z) => ((z + 340) / 540) * 360;
  const drawMap = () => {
    ctx.clearRect(0, 0, 360, 360);
    ctx.fillStyle = 'rgba(10,16,32,.88)'; ctx.fillRect(0, 0, 360, 360);
    ctx.strokeStyle = '#6b7389'; ctx.lineWidth = 6;
    ctx.beginPath();
    city.roads.eastWest.forEach((z) => { ctx.moveTo(sx(-265), sz(z)); ctx.lineTo(sx(265), sz(z)); });
    city.roads.northSouth.forEach((x) => { ctx.moveTo(sx(x), sz(-305)); ctx.lineTo(sx(x), sz(155)); });
    ctx.stroke();
    ctx.fillStyle = '#e0b45c'; ctx.fillRect(sx(-23), sz(-16), sx(23) - sx(-23), sz(19) - sz(-16));
    ctx.font = '700 20px Arial'; ctx.textAlign = 'center';
    ctx.fillStyle = '#4ade80'; ctx.fillRect(sx(YARD.x0), sz(YARD.z0), sx(YARD.x1) - sx(YARD.x0), sz(YARD.z1) - sz(YARD.z0));
    ctx.fillText('YARD', sx(-80), sz(YARD.z1) + 22);
    if (job && job.points) { ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 7; ctx.beginPath(); job.points.forEach(([x, z], i) => ctx[i ? 'lineTo' : 'moveTo'](sx(x), sz(z))); ctx.stroke(); }
    if (job) { ctx.fillStyle = '#ffc83d'; ctx.beginPath(); ctx.arc(sx(job.x), sz(job.z), 11, 0, 7); ctx.fill(); }
    ctx.save();
    ctx.translate(sx(truck.position.x), sz(truck.position.z));
    ctx.rotate(-heading);
    ctx.fillStyle = '#ff4d3d'; ctx.beginPath(); ctx.moveTo(24, 0); ctx.lineTo(-16, 15); ctx.lineTo(-16, -15); ctx.fill();
    ctx.restore();
  };

  // ---------- modes ----------
  const setDrive = () => {
    mode = 'drive';
    speed = 0; keys.clear();
    driveBtn.classList.add('on');
    pad.classList.add('open');
    mini.classList.add('open');
  };
  const setMode = (next) => {
    endJob();
    skip.classList.remove('open');
    mode = next;
    speed = 0;
    keys.clear();
    card.classList.remove('open');
    document.documentElement.classList.toggle('jx-explore', !!mode);
    driveBtn.classList.toggle('on', mode === 'drive');
    droneBtn.classList.toggle('on', mode === 'drone');
    pad.classList.toggle('open', mode === 'drive');
    mini.classList.toggle('open', mode === 'drive');
    if (mode === 'drive') { truck.position.set(6, 0, 24.5); heading = 0; }
    hint.textContent = mode === 'drive' ? 'Arrow / WASD se chalayein · H = horn · Esc = bahar' : mode === 'drone' ? 'Drone tour · material par tap karein · Esc = bahar' : '';
    canvas.setAttribute('aria-hidden', mode ? 'false' : 'true');
  };
  button(document.documentElement.dataset.game === '1' ? '☀️ <b>Din</b>' : '🌓 <b>Auto</b>', 'Din / raat', (b) => {
    const game = document.documentElement.dataset.game === '1';
    // website: Auto → Din → Raat. Game (starts in daylight): Din → Shaam → Raat
    time = game ? (time === null || time === 'day' ? 'dusk' : time === 'dusk' ? 'night' : 'day') : time === null ? 'day' : time === 'day' ? 'night' : null;
    b.innerHTML = { day: '☀️ <b>Din</b>', dusk: '🌇 <b>Shaam</b>', night: '🌙 <b>Raat</b>' }[time] || '🌓 <b>Auto</b>';
  });
  button('🌧️ <b>Baarish</b>', 'Baarish aur badal', (b) => {
    raining = !raining;
    b.classList.toggle('on', raining);
    rain.visible = clouds.visible = raining;
  });
  const driveBtn = button('🚚 <b>Truck chalao</b>', 'Khud truck chalayein', () => setMode(mode === 'drive' ? null : 'drive'));
  button('🎯 <b>Delivery</b>', 'Delivery game', () => (job ? setMode(null) : pickMaterial()));
  const droneBtn = button('🛸 <b>Drone</b>', 'Drone tour', () => setMode(mode === 'drone' ? null : 'drone'));
  button('🔇 <b>Sound</b>', 'Sound on / off', (b) => {
    soundOn = !soundOn;
    if (soundOn && !audio) initAudio();
    if (audio) soundOn ? audio.resume() : audio.suspend();
    b.innerHTML = soundOn ? '🔊 <b>Sound</b>' : '🔇 <b>Sound</b>';
    b.classList.toggle('on', soundOn);
    horn();
  });

  const map = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
  addEventListener('keydown', (e) => {
    if (e.code === 'Escape') { card.classList.remove('open'); if (mode) setMode(null); return; }
    if (mode !== 'drive') return;
    if (e.code === 'KeyH') horn();
    if (map[e.code]) { keys.add(map[e.code]); e.preventDefault(); }
  });
  addEventListener('keyup', (e) => keys.delete(map[e.code]));
  addEventListener('blur', () => keys.clear());
  pad.querySelectorAll('button').forEach((b) => {
    const k = b.dataset.k;
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); if (k === 'horn') horn(); else keys.add(k); });
    ['pointerup', 'pointercancel'].forEach((n) => b.addEventListener(n, () => keys.delete(k)));
  });

  // ---------- material tags and tap ----------
  const open = (m) => {
    card.innerHTML = `<button class="x" aria-label="Band karein">✕</button><h4>${m.name}</h4><p>${m.text}</p>
      <a class="go" href="https://wa.me/918292624319?text=${encodeURIComponent('Namaste! Mujhe ' + m.name + ' ka rate chahiye.')}" target="_blank" rel="noopener">WhatsApp par rate poochein</a>
      <button class="calc">Calculator kholein</button>
      <a class="calc" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('Jai Mata Di Building Material Supplier, Rasoiya Dhamna, Barhi, Hazaribagh 825405')}" target="_blank" rel="noopener">📍 Dukaan ka raasta</a>`;
    card.classList.add('open');
    card.querySelector('.x').onclick = () => card.classList.remove('open');
    card.querySelector('button.calc').onclick = () => { setMode(null); card.classList.remove('open'); const order = document.getElementById('order'); if (order) order.scrollIntoView({ behavior: 'smooth' }); else location.href = './#order'; };
  };
  const tags = MATERIALS.map((m) => { const b = el('button', 'jx-tag', m.name.split(' ')[0]); b.type = 'button'; b.addEventListener('click', () => open(m)); return { m, b, p: new THREE.Vector3(...m.at) }; });
  const ray = new THREE.Raycaster();
  addEventListener('click', (e) => {
    // only clicks on open background, never on page content
    if (e.target.closest('a,button,input,select,textarea,label,[onclick],[class*="card"],[class*="slip"],h1,h2,h3,p,header,nav,form,#build')) return;
    ray.setFromCamera(new THREE.Vector2((e.clientX / canvas.clientWidth) * 2 - 1, -(e.clientY / canvas.clientHeight) * 2 + 1), camera);
    const hit = MATERIALS.find((m) => ray.ray.distanceSqToPoint(new THREE.Vector3(m.at[0], 1, m.at[2])) < 5);
    if (hit) open(hit);
  });

  // ---------- driving ----------
  const solid = [[-23, 23, -16, 19], ...YARD_SOLIDS, ...city.boxes];
  const blocked = (x, z, h) => {
    if (Math.abs(x) > 262 || z > 150 || z < -300) return true;
    return [3.4, 0, -3.4].some((o) => {
      const px = x + Math.cos(h) * o, pz = z - Math.sin(h) * o;
      return solid.some(([a, b, c, d]) => px > a - 1.1 && px < b + 1.1 && pz > c - 1.1 && pz < d + 1.1)
        || city.cars.some((car) => Math.hypot(car.mesh.position.x - px, car.mesh.position.z - pz) < 2.1);
    });
  };
  const drive = (dt) => {
    const gas = (keys.has('up') ? 1 : 0) - (keys.has('down') ? 1 : 0);
    speed += gas * 11 * dt;
    if (!gas) speed *= Math.pow(0.35, dt);
    speed = THREE.MathUtils.clamp(speed, -7, 20);
    const steer = (keys.has('left') ? 1 : 0) - (keys.has('right') ? 1 : 0);
    const h = heading + steer * 1.3 * dt * THREE.MathUtils.clamp(speed / 6, -1, 1);
    const x = truck.position.x + Math.cos(h) * speed * dt, z = truck.position.z - Math.sin(h) * speed * dt;
    // already touching something: always allow moving so the truck can never stick
    if (!blocked(x, z, h) || blocked(truck.position.x, truck.position.z, heading)) {
      truck.position.set(x, 0, z);
      heading = h;
      wheels.forEach((w) => { w.wheel.rotation.z -= (speed * dt) / 0.6; });
    } else speed = 0;
    truck.rotation.y = heading;
    wheels.forEach((w) => { if (w.steer) w.pivot.rotation.y = steer * 0.42; });
  };

  const chase = new THREE.Vector3(), look = new THREE.Vector3();
  return {
    exploring: () => !!mode,
    driving: () => mode === 'drive' || mode === 'job',
    focus: () => focus,
    time: () => time,
    rain: () => raining,
    update(dt, t) {
      if (job && (job.phase === 'load' || job.phase === 'route' || job.phase === 'unload')) {
        stepJob(dt);
      } else if (mode === 'drive' && !(job && job.phase === 'done')) {
        drive(dt);
        const p = truck.position;
        chase.set(p.x - Math.cos(heading) * 17, 8.5, p.z + Math.sin(heading) * 17);
        camera.position.lerp(chase, Math.min(1, dt * 4));
        look.set(p.x + Math.cos(heading) * 5, 2, p.z - Math.sin(heading) * 5);
        camera.lookAt(look);
        focus.set(p.x, 0, p.z);
        if (job && job.phase === 'drive') {
          job.time += dt;
          const dx = job.x - p.x, dz = job.z - p.z, far = Math.hypot(dx, dz);
          arrow.position.set(p.x, 7 + Math.sin(t * 4) * 0.3, p.z);
          // point along the route: towards the next corner
          const pts = job.points;
          job.leg = job.leg || 1;
          if (job.leg < pts.length - 1 && Math.hypot(pts[job.leg][0] - p.x, pts[job.leg][1] - p.z) < 9) job.leg++;
          arrow.rotation.y = Math.atan2(p.z - pts[job.leg][1], pts[job.leg][0] - p.x);
          ring.scale.setScalar(1 + Math.sin(t * 3) * 0.12);
          say(`${job.m.name.split(' ')[0]} pahunchayein: ${job.name} · ${Math.round(far)} m`);
          if (far < 9 && Math.abs(speed) < 8) unload();
        }
        drawMap();
      } else {
        wheels.forEach((w) => { if (w.steer) w.pivot.rotation.y = 0; });
      }
      if (!mode) focus.set(0, 0, 0);
      if (mode === 'drone') {
        focus.set(0, 0, 0);
        droneT += dt;
        const a = droneT * 0.16, r = 46 + Math.sin(droneT * 0.23) * 20;
        camera.position.set(Math.sin(a) * r, 24 + Math.sin(droneT * 0.31) * 14, Math.cos(a) * r);
        camera.lookAt(0, 4, 0);
      }
      const tipping = job && (job.phase === 'unload' || job.phase === 'done');
      city.cars.forEach((c) => { c.mesh.visible = !(tipping && c.mesh.position.distanceTo(truck.position) < 24); });
      if (raining) {
        drops.forEach((d, i) => {
          d[1] -= 38 * dt; if (d[1] < 0) d[1] += 40;
          const x = camera.position.x + d[0], z = camera.position.z + d[2] - 25;
          rp.set([x, d[1], z, x + 0.12, d[1] + 1.1, z], i * 6);
        });
        rainGeo.attributes.position.needsUpdate = true;
        clouds.children.forEach((c) => { c.position.x += dt * 1.6; if (c.position.x > 150) c.position.x = -150; });
      }
      if (soundOn && audio) {
        engine.frequency.value = 42 + Math.abs(speed) * 5;
        engineGain.gain.value = mode === 'drive' ? 0.12 + Math.abs(speed) * 0.004 : 0;
        rainGain.gain.value = raining ? 0.09 : 0;
      }
      tags.forEach(({ b, p }) => {
        const v = p.clone().project(camera);
        const show = mode && !job && v.z < 1 && Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.85;
        b.style.display = show ? 'block' : 'none';
        if (show) b.style.transform = `translate(-50%,-100%) translate(${(v.x + 1) * canvas.clientWidth / 2}px,${(1 - v.y) * canvas.clientHeight / 2}px)`;
      });
    }
  };
}
