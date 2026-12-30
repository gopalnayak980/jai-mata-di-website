// ==========================================================================
// JAI MATA DI — 3D UTILS (Phase A)
// Quality detection, reduced-motion, IO helpers, texture loader, dispose.
// ==========================================================================

export const isBrowser = typeof window !== 'undefined';

export function prefersReducedMotion() {
  return isBrowser && window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function isWebGLAvailable() {
  if (!isBrowser) return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl') ||
               canvas.getContext('experimental-webgl');
    return !!gl;
  } catch (e) {
    return false;
  }
}

export function detectQualityTier() {
  if (!isBrowser) return 'low';
  const cores = navigator.hardwareConcurrency || 2;
  const mem = navigator.deviceMemory || 2;
  const dpr = window.devicePixelRatio || 1;
  const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);

  if (isMobile) return (cores >= 6 && mem >= 4) ? 'medium' : 'low';
  if (cores >= 8 && mem >= 8) return 'high';
  if (cores >= 4 && mem >= 4) return 'medium';
  return 'low';
}

export function clamp(v, min, max) { return Math.min(max, Math.max(min, v)); }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

// --- IntersectionObserver: fire cb when el enters/exits viewport ---
export function observeVisibility(el, cb, opts = {}) {
  if (!isBrowser || !('IntersectionObserver' in window)) {
    cb(true);
    return { disconnect() {} };
  }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => cb(e.isIntersecting, e));
  }, { root: null, rootMargin: opts.rootMargin || '200px', threshold: opts.threshold ?? 0.01 });
  io.observe(el);
  return io;
}

// --- Preload an image as a Promise ---
export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Image failed: ' + src));
    img.src = src;
  });
}

// --- Canvas texture helper for placeholders ---
export function makeCanvasTexture(drawFn, w = 512, h = 512) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  drawFn(ctx, w, h);
  // Caller wraps in THREE.CanvasTexture
  return c;
}

// --- Dispose a Three scene graph (geometries, materials, textures) ---
export function disposeObject(root) {
  if (!root) return;
  root.traverse((obj) => {
    if (obj.geometry && obj.geometry.dispose) obj.geometry.dispose();
    const mats = Array.isArray(obj.material) ? obj.material : (obj.material ? [obj.material] : []);
    mats.forEach((m) => {
      if (!m) return;
      for (const k in m) {
        const v = m[k];
        if (v && v.isTexture && v.dispose) v.dispose();
      }
      if (m.dispose) m.dispose();
    });
  });
}

// --- Placeholder registry (greppable) ---
if (isBrowser) {
  window.__JMD_3D_PLACEHOLDERS__ = window.__JMD_3D_PLACEHOLDERS__ || [];
  window.__JMD_3D_REGISTER_PLACEHOLDER__ = (name) => {
    if (!window.__JMD_3D_PLACEHOLDERS__.includes(name)) {
      window.__JMD_3D_PLACEHOLDERS__.push(name);
    }
  };
}