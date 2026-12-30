// ==========================================================================
// JAI MATA DI — 3D UI POLISH (Phase D)
// Adds: click ripple on magnetic buttons, refined tilt with perspective,
// scroll-link smooth scroll (reduced-motion aware), focus trap utility.
// Everything from Phase A preserved.
// ==========================================================================
import { prefersReducedMotion } from './3d-utils.js';

export function initLoader(sectionEl) {
  const loader = sectionEl.querySelector('.jmd3d-loader');
  const fill = sectionEl.querySelector('.jmd3d-loader-fill');
  if (!loader) return { setProgress() {}, done() {} };
  let p = 8;
  const setProgress = (v) => {
    p = Math.max(p, Math.min(100, v));
    if (fill) fill.style.width = p + '%';
  };
  const done = () => {
    setProgress(100);
    setTimeout(() => loader.classList.add('is-done'), 250);
  };
  return { setProgress, done, loader };
}

export function initMagnetic(el) {
  if (prefersReducedMotion()) return;
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

  const strength = 0.35;
  const onMove = (e) => {
    const r = el.getBoundingClientRect();
    const mx = e.clientX - (r.left + r.width / 2);
    const my = e.clientY - (r.top + r.height / 2);
    el.style.transform = `translate(${mx * strength}px, ${my * strength}px)`;
  };
  const onLeave = () => { el.style.transform = ''; };

  // Click ripple (one-shot, respects reduced motion)
  const onDown = (e) => {
    const r = el.getBoundingClientRect();
    const ripple = document.createElement('span');
    ripple.className = 'jmd3d-ripple';
    const size = Math.max(r.width, r.height);
    ripple.style.width = ripple.style.height = size + 'px';
    ripple.style.left = (e.clientX - r.left - size / 2) + 'px';
    ripple.style.top = (e.clientY - r.top - size / 2) + 'px';
    el.appendChild(ripple);
    setTimeout(() => ripple.remove(), 600);
  };

  el.addEventListener('mousemove', onMove);
  el.addEventListener('mouseleave', onLeave);
  el.addEventListener('blur', onLeave);
  el.addEventListener('pointerdown', onDown);
}

export function initTilt(el) {
  if (prefersReducedMotion()) return;
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

  const max = 10;
  const onMove = (e) => {
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    el.style.transform =
      `perspective(800px) rotateY(${px * max}deg) rotateX(${-py * max}deg) translateZ(0)`;
  };
  const onLeave = () => { el.style.transform = ''; };
  el.addEventListener('mousemove', onMove);
  el.addEventListener('mouseleave', onLeave);
}

export function initTextReveal(root = document) {
  const els = root.querySelectorAll('.jmd3d-reveal');
  if (!els.length) return;
  if (prefersReducedMotion()) { els.forEach((el) => el.classList.add('is-in')); return; }
  if (!('IntersectionObserver' in window)) { els.forEach((el) => el.classList.add('is-in')); return; }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
    });
  }, { rootMargin: '0px 0px -40px 0px', threshold: 0.1 });
  els.forEach((el) => io.observe(el));
}

export function initCustomCursor(sectionEl) {
  if (prefersReducedMotion()) return;
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

  const cursor = document.createElement('div');
  cursor.className = 'jmd3d-cursor';
  cursor.setAttribute('aria-hidden', 'true');
  document.body.appendChild(cursor);

  let raf = 0;
  let tx = 0, ty = 0, cx = 0, cy = 0;
  const onMove = (e) => {
    tx = e.clientX; ty = e.clientY;
    if (!raf) loop();
  };
  const loop = () => {
    cx += (tx - cx) * 0.22;
    cy += (ty - cy) * 0.22;
    cursor.style.transform = `translate(${cx}px, ${cy}px) translate(-50%, -50%)`;
    raf = requestAnimationFrame(loop);
  };
  const onEnter = () => cursor.classList.add('is-active');
  const onLeave = () => cursor.classList.remove('is-active');
  const onHot = (e) => {
    if (e.target.closest('button, a, .jmd3d-hotspot, .jmd3d-mat-chip, input, [role="button"]')) {
      cursor.classList.add('is-hot');
    } else {
      cursor.classList.remove('is-hot');
    }
  };
  sectionEl.addEventListener('mouseenter', onEnter);
  sectionEl.addEventListener('mouseleave', onLeave);
  sectionEl.addEventListener('mousemove', onMove);
  sectionEl.addEventListener('mouseover', onHot);
  sectionEl.classList.add('jmd3d-cursor-on');

  return () => {
    cancelAnimationFrame(raf);
    cursor.remove();
    sectionEl.removeEventListener('mouseenter', onEnter);
    sectionEl.removeEventListener('mouseleave', onLeave);
    sectionEl.removeEventListener('mousemove', onMove);
    sectionEl.removeEventListener('mouseover', onHot);
    sectionEl.classList.remove('jmd3d-cursor-on');
  };
}

export function initCounters(root = document) {
  const els = root.querySelectorAll('[data-jmd3d-count]');
  if (!els.length) return;
  const run = (el) => {
    const target = parseFloat(el.getAttribute('data-jmd3d-count')) || 0;
    const dur = 1400;
    const start = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = Math.round(target * eased).toLocaleString('en-IN');
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  if (prefersReducedMotion() || !('IntersectionObserver' in window)) {
    els.forEach((el) => run(el));
    return;
  }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) { run(e.target); io.unobserve(e.target); }
    });
  }, { threshold: 0.4 });
  els.forEach((el) => io.observe(el));
}

// Focus trap utility for walkthrough overlay
export function trapFocus(container) {
  const focusables = () => container.querySelectorAll(
    'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])'
  );
  function onKey(e) {
    if (e.key !== 'Tab') return;
    const list = focusables();
    if (!list.length) return;
    const first = list[0];
    const last = list[list.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault(); last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault(); first.focus();
    }
  }
  container.addEventListener('keydown', onKey);
  return { release() { container.removeEventListener('keydown', onKey); } };
}

// Smooth scroll for anchor links (reduced-motion aware)
export function initSmoothScroll(root = document) {
  if (prefersReducedMotion()) return;
  root.querySelectorAll('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const id = a.getAttribute('href').slice(1);
      if (!id) return;
      const target = document.getElementById(id);
      if (!target) return;
      e.preventDefault();
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      history.replaceState(null, '', '#' + id);
    });
  });
}