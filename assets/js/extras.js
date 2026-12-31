// Day/night, rain, drive-the-truck, drone tour, material tags and sound.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

const MATERIALS = [
  { key: 'etta', name: 'Eet (Red Clay Bricks)', at: [-17.2, 2.2, 2.5], text: 'Bhatte ki pakki laal eet. Deewar, boundary aur chinai ke liye.' },
  { key: 'balu', name: 'Balu (River Sand)', at: [-17, 2.4, 8], text: 'Chhani hui nadi ki balu. Plaster, jodai aur dhalai ke liye.' },
  { key: 'gitti', name: 'Gitti (Stone Chips)', at: [-17, 2.2, 13.5], text: '10mm, 20mm aur 40mm. Neev, column aur chhat ki dhalai ke liye.' }
];

export function buildExtras({ scene, camera, truck, wheels, city, canvas }) {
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

  // ---------- modes ----------
  const setMode = (next) => {
    mode = next;
    speed = 0;
    keys.clear();
    card.classList.remove('open');
    document.documentElement.classList.toggle('jx-explore', !!mode);
    driveBtn.classList.toggle('on', mode === 'drive');
    droneBtn.classList.toggle('on', mode === 'drone');
    pad.classList.toggle('open', mode === 'drive');
    if (mode === 'drive') { truck.position.set(6, 0, 24.5); heading = 0; }
    hint.textContent = mode === 'drive' ? 'Arrow / WASD se chalayein · H = horn · Esc = bahar' : mode === 'drone' ? 'Drone tour · material par tap karein · Esc = bahar' : '';
    canvas.setAttribute('aria-hidden', mode ? 'false' : 'true');
  };
  button('🌓 <b>Auto</b>', 'Din / raat', (b) => {
    time = time === null ? 'day' : time === 'day' ? 'night' : null;
    b.innerHTML = time === 'day' ? '☀️ <b>Din</b>' : time === 'night' ? '🌙 <b>Raat</b>' : '🌓 <b>Auto</b>';
  });
  button('🌧️ <b>Baarish</b>', 'Baarish aur badal', (b) => {
    raining = !raining;
    b.classList.toggle('on', raining);
    rain.visible = clouds.visible = raining;
  });
  const driveBtn = button('🚚 <b>Truck chalao</b>', 'Khud truck chalayein', () => setMode(mode === 'drive' ? null : 'drive'));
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
    if (e.code === 'Escape' && mode) return setMode(null);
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
    card.querySelector('.calc').onclick = () => { setMode(null); card.classList.remove('open'); document.getElementById('order')?.scrollIntoView({ behavior: 'smooth' }); };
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
  const solid = [[-23, 23, -16, 19], ...city.boxes];
  const blocked = (x, z, h) => {
    if (Math.abs(x) > 128 || z > 80 || z < -135) return true;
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
    driving: () => mode === 'drive',
    time: () => time,
    rain: () => raining,
    update(dt, t) {
      if (mode === 'drive') {
        drive(dt);
        const p = truck.position;
        chase.set(p.x - Math.cos(heading) * 17, 8.5, p.z + Math.sin(heading) * 17);
        camera.position.lerp(chase, Math.min(1, dt * 4));
        look.set(p.x + Math.cos(heading) * 5, 2, p.z - Math.sin(heading) * 5);
        camera.lookAt(look);
      } else {
        wheels.forEach((w) => { if (w.steer) w.pivot.rotation.y = 0; });
      }
      if (mode === 'drone') {
        droneT += dt;
        const a = droneT * 0.16, r = 46 + Math.sin(droneT * 0.23) * 20;
        camera.position.set(Math.sin(a) * r, 24 + Math.sin(droneT * 0.31) * 14, Math.cos(a) * r);
        camera.lookAt(0, 4, 0);
      }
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
        const show = mode && v.z < 1 && Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.85;
        b.style.display = show ? 'block' : 'none';
        if (show) b.style.transform = `translate(-50%,-100%) translate(${(v.x + 1) * canvas.clientWidth / 2}px,${(1 - v.y) * canvas.clientHeight / 2}px)`;
      });
    }
  };
}
