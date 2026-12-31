// ==========================================================================
// JAI MATA DI — SCENE 5: WALKTHROUGH (Phase D)
// Adds: focus trap, aria-live room announcement, keyboard room shortcuts.
// ==========================================================================
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { clamp } from './3d-utils.js';
import { trapFocus } from './3d-ui.js';

const ROOMS = {
  living:   { pos: [0, 2.2, 3],     look: [0, 2.2, -4],     label: 'Living Room',   key: '1' },
  kitchen:  { pos: [4.3, 2.2, 2.8], look: [8, 2.2, -3],     label: 'Kitchen & Dining', key: '2' },
  bed1:     { pos: [-4.3, 2.2, 3],  look: [-8, 2.2, -1],    label: 'Guest Bedroom', key: '3' },
  bed2:     { pos: [-4.3, 5.6, 3],  look: [-8, 5.6, -1],    label: 'Master Bedroom', key: '4' },
  bathroom: { pos: [-5.7, 2.2, -4.6], look: [-7, 2.2, -8],  label: 'Bathroom',      key: '5' },
  lounge:   { pos: [0, 5.6, 3],     look: [0, 5.6, -4],     label: 'Family Lounge', key: '6' },
  terrace:  { pos: [-1, 12.4, 3],   look: [3, 12, -5],      label: 'Terrace',       key: '7' }
};

const EYE_HEIGHT = 1.7;
const WALK_SPEED = 3.2;
const MOUSE_SENSITIVITY = 0.0022;
const COLLISION_RADIUS = 0.35;

export function buildWalkthrough(core, sectionEl) {
  const { scene, camera, renderer, sun, hemi } = core;
  const dom = renderer.domElement;

  const overlay = document.createElement('div');
  overlay.className = 'jmd3d-walkthrough-overlay';
  overlay.setAttribute('aria-hidden', 'true');
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'House walkthrough');
  overlay.innerHTML = `
    <div class="jmd3d-wt-hud">
      <div class="jmd3d-wt-room" id="jmd3dWtRoom" aria-live="polite">Living Room</div>
      <div class="jmd3d-wt-hint">WASD / Arrows · Drag to look · 1–7 rooms · Esc to exit</div>
    </div>
    <button type="button" class="jmd3d-wt-exit" id="jmd3dWtExit" aria-label="Exit walkthrough">✕ Exit</button>
    <div class="jmd3d-wt-shortcuts" role="group" aria-label="Room shortcuts">
      ${Object.entries(ROOMS).map(([k, r]) =>
        `<button type="button" class="jmd3d-wt-room-btn" data-room="${k}" aria-keyshortcuts="${r.key}">${r.label}</button>`
      ).join('')}
    </div>
    <div class="jmd3d-wt-minimap" aria-label="Minimap">
      <canvas id="jmd3dWtMinimap" width="160" height="160"></canvas>
    </div>
    <div class="jmd3d-wt-joystick" id="jmd3dWtJoystick" aria-label="Movement joystick">
      <div class="jmd3d-wt-joystick-base"><div class="jmd3d-wt-joystick-knob"></div></div>
    </div>
  `;
  sectionEl.appendChild(overlay);

  const state = {
    active: false,
    yaw: 0, pitch: 0,
    keys: {},
    velocity: new THREE.Vector3(),
    joystick: { active: false, dx: 0, dy: 0, touchId: null },
    pointerDrag: { active: false, lastX: 0, lastY: 0 },
    savedCamera: { pos: new THREE.Vector3(), quat: new THREE.Quaternion() },
    roomCurrent: 'living'
  };

  let focusTrap = null;

  function lookAtRoom(roomKey) {
    const r = ROOMS[roomKey];
    if (!r) return;
    state.roomCurrent = roomKey;
    camera.position.set(r.pos[0], r.pos[1], r.pos[2]);
    const [lx, ly, lz] = r.look;
    const dx = lx - r.pos[0], dy = ly - r.pos[1], dz = lz - r.pos[2];
    state.yaw = Math.atan2(-dx, -dz);
    state.pitch = Math.atan2(dy, Math.hypot(dx, dz));
    applyCameraRotation();
    updateRoomLabel();
    announceRoom(r.label);
  }

  function applyCameraRotation() {
    const qYaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), state.yaw);
    const qPitch = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), state.pitch);
    camera.quaternion.copy(qYaw).multiply(qPitch);
  }

  function updateRoomLabel() {
    const el = overlay.querySelector('#jmd3dWtRoom');
    if (el) el.textContent = ROOMS[state.roomCurrent]?.label || '—';
  }

  function announceRoom(label) {
    const el = overlay.querySelector('#jmd3dWtRoom');
    if (el) {
      el.setAttribute('aria-live', 'polite');
      el.textContent = label;
    }
  }

  let collisionBoxes = [];
  function collectCollisionBoxes() {
    collisionBoxes = [];
    scene.traverse((o) => {
      if (o.name && o.name.startsWith('collision_')) {
        if (!o.geometry) return;
        o.geometry.computeBoundingBox();
        const bb = o.geometry.boundingBox.clone();
        bb.applyMatrix4(o.matrixWorld);
        collisionBoxes.push(bb);
      }
    });
  }

  function collides(x, z) {
    if (collisionBoxes.length === 0) return false;
    const test = new THREE.Vector3(x, camera.position.y - 0.8, z); // waist height
    const r = COLLISION_RADIUS;
    for (let i = 0; i < collisionBoxes.length; i++) {
      const bb = collisionBoxes[i];
      if (test.x > bb.min.x - r && test.x < bb.max.x + r &&
          test.z > bb.min.z - r && test.z < bb.max.z + r &&
          test.y > bb.min.y && test.y < bb.max.y) {
        return true;
      }
    }
    return false;
  }

  function onKeyDown(e) {
    if (!state.active) return;
    const k = e.key.toLowerCase();
    if (['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(k)) {
      state.keys[k] = true;
      e.preventDefault();
    }
    if (k === 'escape') { exit(); return; }
    // Room shortcut number keys
    const numKey = ['1','2','3','4','5','6','7'].find(n => n === k);
    if (numKey) {
      const room = Object.entries(ROOMS).find(([, r]) => r.key === numKey);
      if (room) { lookAtRoom(room[0]); e.preventDefault(); }
    }
  }
  function onKeyUp(e) {
    const k = e.key.toLowerCase();
    state.keys[k] = false;
  }

  function onPointerDown(e) {
    if (!state.active) return;
    if (e.target !== dom) return;
    state.pointerDrag.active = true;
    state.pointerDrag.lastX = e.clientX;
    state.pointerDrag.lastY = e.clientY;
    dom.setPointerCapture?.(e.pointerId);
  }
  function onPointerMove(e) {
    if (!state.active || !state.pointerDrag.active) return;
    const dx = e.clientX - state.pointerDrag.lastX;
    const dy = e.clientY - state.pointerDrag.lastY;
    state.pointerDrag.lastX = e.clientX;
    state.pointerDrag.lastY = e.clientY;
    state.yaw   -= dx * MOUSE_SENSITIVITY;
    state.pitch -= dy * MOUSE_SENSITIVITY;
    state.pitch = clamp(state.pitch, -Math.PI / 3, Math.PI / 3);
    applyCameraRotation();
  }
  function onPointerUp(e) {
    state.pointerDrag.active = false;
    dom.releasePointerCapture?.(e.pointerId);
  }

  function setupJoystick() {
    const joy = overlay.querySelector('#jmd3dWtJoystick');
    const base = joy.querySelector('.jmd3d-wt-joystick-base');
    const knob = joy.querySelector('.jmd3d-wt-joystick-knob');
    let baseRect = null;
    const start = (e) => {
      if (!state.active) return;
      const touch = e.touches ? e.touches[0] : e;
      baseRect = base.getBoundingClientRect();
      state.joystick.active = true;
      state.joystick.touchId = touch.identifier ?? 'mouse';
      move(touch);
      e.preventDefault();
    };
    const move = (e) => {
      if (!state.joystick.active) return;
      const touch = e.touches
        ? Array.from(e.touches).find(t => t.identifier === state.joystick.touchId) || e.touches[0]
        : e;
      if (!touch || !baseRect) return;
      const cx = baseRect.left + baseRect.width / 2;
      const cy = baseRect.top + baseRect.height / 2;
      const dx = touch.clientX - cx;
      const dy = touch.clientY - cy;
      const maxR = baseRect.width / 2;
      const dist = Math.hypot(dx, dy);
      const scale = dist > maxR ? maxR / dist : 1;
      state.joystick.dx = (dx * scale) / maxR;
      state.joystick.dy = (dy * scale) / maxR;
      knob.style.transform = `translate(${dx * scale}px, ${dy * scale}px)`;
    };
    const end = () => {
      state.joystick.active = false;
      state.joystick.dx = 0;
      state.joystick.dy = 0;
      knob.style.transform = '';
    };
    base.addEventListener('touchstart', start, { passive: false });
    base.addEventListener('touchmove', move, { passive: false });
    base.addEventListener('touchend', end);
    base.addEventListener('touchcancel', end);
    base.addEventListener('mousedown', start);
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', end);
  }

  let minimapCtx = null;
  function drawMinimap() {
    const canvas = overlay.querySelector('#jmd3dWtMinimap');
    if (!canvas) return;
    if (!minimapCtx) minimapCtx = canvas.getContext('2d');
    const ctx = minimapCtx;
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    const worldW = 22, worldH = 22;
    const toX = (x) => ((x + worldW / 2) / worldW) * w;
    const toY = (z) => ((z + worldH / 2) / worldH) * h;
    ctx.strokeStyle = 'rgba(242,183,5,0.6)';
    ctx.lineWidth = 1;
    const rooms = [
      { x: -10, z: -8, w: 6.5, h: 12 },
      { x: -3.5, z: -8, w: 7, h: 12 },
      { x: 3.5, z: -8, w: 6.5, h: 12 }
    ];
    rooms.forEach(r => {
      ctx.strokeRect(toX(r.x), toY(r.z), (r.w / worldW) * w, (r.h / worldH) * h);
    });
    const px = toX(camera.position.x);
    const py = toY(camera.position.z);
    ctx.fillStyle = '#F2B705';
    ctx.beginPath();
    ctx.arc(px, py, 4, 0, Math.PI * 2);
    ctx.fill();
    const hx = px + Math.sin(-state.yaw) * 10;
    const hy = py + Math.cos(-state.yaw) * 10;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(hx, hy);
    ctx.stroke();
  }

  function enter(startRoom = 'living') {
    if (state.active) return;
    state.active = true;
    core.walking = true;
    overlay.setAttribute('aria-hidden', 'false');
    overlay.classList.add('is-active');
    state.savedCamera.pos.copy(camera.position);
    state.savedCamera.quat.copy(camera.quaternion);
    collectCollisionBoxes();
    lookAtRoom(startRoom);
    core.interiorLights.visible = true;
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerup', onPointerUp);
    document.body.classList.add('jmd3d-in-walkthrough');
    // Focus trap
    focusTrap = trapFocus(overlay);
    // Focus the exit button so keyboard users can Tab around overlay
    const exitBtn = overlay.querySelector('#jmd3dWtExit');
    if (exitBtn) setTimeout(() => exitBtn.focus(), 50);
  }

  function exit() {
    if (!state.active) return;
    state.active = false;
    core.walking = false;
    overlay.setAttribute('aria-hidden', 'true');
    overlay.classList.remove('is-active');
    camera.position.copy(state.savedCamera.pos);
    camera.quaternion.copy(state.savedCamera.quat);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    dom.removeEventListener('pointerdown', onPointerDown);
    dom.removeEventListener('pointermove', onPointerMove);
    dom.removeEventListener('pointerup', onPointerUp);
    document.body.classList.remove('jmd3d-in-walkthrough');
    if (focusTrap) { focusTrap.release(); focusTrap = null; }
    // Restore focus to the "enter walkthrough" button
    const enterBtn = sectionEl.querySelector('#jmd3dEnterWalkthrough');
    if (enterBtn) enterBtn.focus();
  }

  core.onUpdate((dt) => {
    if (!state.active) return;
    let forward = 0, strafe = 0;
    if (state.keys['w'] || state.keys['arrowup']) forward += 1;
    if (state.keys['s'] || state.keys['arrowdown']) forward -= 1;
    if (state.keys['a'] || state.keys['arrowleft']) strafe -= 1;
    if (state.keys['d'] || state.keys['arrowright']) strafe += 1;
    if (state.joystick.active) {
      forward += -state.joystick.dy;
      strafe  +=  state.joystick.dx;
    }
    const len = Math.hypot(forward, strafe);
    if (len > 1) { forward /= len; strafe /= len; }
    const sinY = Math.sin(state.yaw);
    const cosY = Math.cos(state.yaw);
    const fx = -sinY, fz = -cosY;
    const rx = cosY, rz = -sinY;
    const moveX = (fx * forward + rx * strafe) * WALK_SPEED * dt;
    const moveZ = (fz * forward + rz * strafe) * WALK_SPEED * dt;
    if (moveX !== 0 || moveZ !== 0) {
      const nx = camera.position.x + moveX;
      const nz = camera.position.z + moveZ;
      if (!collides(nx, camera.position.z)) camera.position.x = nx;
      if (!collides(camera.position.x, nz)) camera.position.z = nz;
    }
    camera.position.y = ROOMS[state.roomCurrent].pos[1];
    camera.position.x = clamp(camera.position.x, -9.7, 9.7);
    camera.position.z = clamp(camera.position.z, -8.2, 5.6);
    drawMinimap();
  });

  overlay.querySelector('#jmd3dWtExit').addEventListener('click', exit);
  overlay.querySelectorAll('.jmd3d-wt-room-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const room = btn.dataset.room;
      if (room) lookAtRoom(room);
    });
  });
  setupJoystick();

  return {
    enter, exit,
    isActive: () => state.active,
    goToRoom: lookAtRoom,
    dispose() { exit(); overlay.remove(); }
  };
}