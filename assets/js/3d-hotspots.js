// ==========================================================================
// JAI MATA DI — MATERIAL HOTSPOTS (Phase B)
// Hotspots overlay on the 3D canvas; clicking calls the existing
// selectMaterialAndOrder('ETTA'|'BALU'|'GITTI') — no duplicate calculator logic.
// ==========================================================================
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

// Hotspot world positions in construction-stage space
const HOTSPOTS = [
  { id: 'etta',  materialCode: 'ETTA',  label: 'Etta · ईंट',  worldPos: new THREE.Vector3(-2.4, 1.8, -3.6) },
  { id: 'balu',  materialCode: 'BALU',  label: 'Balu · बालू', worldPos: new THREE.Vector3( 2.4, 0.5, -3.6) },
  { id: 'gitti', materialCode: 'GITTI', label: 'Gitti · गिट्टी', worldPos: new THREE.Vector3( 0,   0.6,  3.2) }
];

export function buildHotspots(core, sectionEl) {
  const { camera, scene } = core;
  const layer = document.createElement('div');
  layer.className = 'jmd3d-hotspot-layer';
  layer.setAttribute('aria-label', 'Material hotspots');
  sectionEl.appendChild(layer);

  // Only show hotspots when construction is on-screen
  const buttons = HOTSPOTS.map((h) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'jmd3d-hotspot';
    btn.dataset.material = h.id;
    btn.dataset.label = h.label;
    btn.textContent = '?';
    btn.setAttribute('aria-label', 'Get quote for ' + h.label);
    btn.addEventListener('click', () => {
      if (typeof window.selectMaterialAndOrder === 'function') {
        window.selectMaterialAndOrder(h.materialCode);
      }
    });
    layer.appendChild(btn);
    return { def: h, el: btn, projected: new THREE.Vector3() };
  });

  // Update on each frame
  core.onUpdate(() => {
    const w = sectionEl.clientWidth;
    const h = sectionEl.clientHeight;
    buttons.forEach((b) => {
      // Project world position to screen
      const p = b.projected.copy(b.def.worldPos);
      p.project(camera);
      const visible = p.z < 1 && p.z > -1;
      if (!visible) {
        b.el.style.opacity = '0';
        b.el.style.pointerEvents = 'none';
        return;
      }
      const x = (p.x * 0.5 + 0.5) * w;
      const y = (-p.y * 0.5 + 0.5) * h;
      b.el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
      b.el.style.opacity = '1';
      b.el.style.pointerEvents = 'auto';
    });
  });

  // Show only while construction stage is active (4..14)
  function setVisible(show) {
    layer.style.display = show ? '' : 'none';
  }
  setVisible(false);

  return {
    layer,
    setVisible,
    dispose() {
      layer.remove();
    }
  };
}