// ==========================================================================
// JAI MATA DI — 3D INIT (Phase D + Phase E modes)
// Final phase: audio, counters, smooth scroll, final CTA, stats, a11y,
// blueprint/clay modes.
// ==========================================================================
import { prefersReducedMotion, isWebGLAvailable, observeVisibility } from './3d-utils.js';
import { createSceneCore } from './3d-scene.js';
import { buildArrival } from './3d-arrival.js';
import { buildUnload } from './3d-unload.js';
import { buildConstruction } from './3d-construction.js';
import { buildHotspots } from './3d-hotspots.js';
import { buildHouse } from './3d-house.js';
import { buildWalkthrough } from './3d-walkthrough.js';
import { buildAudio } from './3d-audio.js';
import { buildModes } from './3d-modes.js';
import {
  initLoader, initMagnetic, initTilt, initTextReveal,
  initCustomCursor, initCounters, initSmoothScroll
} from './3d-ui.js';

const SECTION_ID = 'build';
const CANVAS_ID = 'jmd3d-canvas';

function showPoster(sectionEl, reason) {
  const poster = sectionEl.querySelector('.jmd3d-poster');
  const canvas = sectionEl.querySelector('#' + CANVAS_ID);
  const loader = sectionEl.querySelector('.jmd3d-loader');
  if (poster) poster.classList.add('is-visible');
  if (canvas) canvas.style.display = 'none';
  if (loader) loader.classList.add('is-done');
  sectionEl.dataset.jmd3dFallback = reason || 'poster';
}

function updateHUD(sectionEl, payload) {
  const tag = sectionEl.querySelector('.jmd3d-stage-tag');
  const name = sectionEl.querySelector('.jmd3d-stage-name');
  const sub  = sectionEl.querySelector('.jmd3d-stage-sub');
  const fill = sectionEl.querySelector('.jmd3d-progress-fill');
  const chip = sectionEl.querySelector('.jmd3d-mat-chip');
  if (tag)  tag.textContent = `Stage ${payload.stageIndex + 1} / ${payload.totalStages || 15}`;
  if (name) name.textContent = payload.stage ? payload.stage.name : '';
  if (sub)  sub.textContent  = payload.stage
    ? `${payload.stage.nameHi} — ${Math.round(payload.stageProgress * 100)}% of stage · ${Math.round(payload.overallProgress * 100)}% total`
    : '';
  if (fill) fill.style.width = Math.round(payload.overallProgress * 100) + '%';
  if (chip) {
    if (payload.stage && payload.stage.material) {
      chip.style.display = '';
      chip.textContent = payload.stage.material.toUpperCase();
      chip.dataset.material = payload.stage.material;
    } else {
      chip.style.display = 'none';
    }
  }
}

function updateStageTimeline(sectionEl, currentIndex) {
  const timeline = sectionEl.querySelector('.jmd3d-stage-timeline');
  if (!timeline) return;
  const steps = timeline.querySelectorAll('.jmd3d-stage-step');
  steps.forEach((step, i) => {
    step.classList.toggle('is-current', i === currentIndex);
    step.classList.toggle('is-done', i < currentIndex);
  });
}

async function mount3D(sectionEl) {
  const canvas = sectionEl.querySelector('#' + CANVAS_ID);
  if (!canvas) return;

  const uiLoader = initLoader(sectionEl);
  uiLoader.setProgress(10);

  const core = createSceneCore(canvas);
  uiLoader.setProgress(20);

  const audio = buildAudio(sectionEl);

  const arrival = buildArrival(core);
  uiLoader.setProgress(40);

  const unload = buildUnload(core, arrival);
  uiLoader.setProgress(55);

  let construction;
  construction = buildConstruction(core, {
    onStageChange: (payload) => {
      setTimeout(() => {
        if (!construction) return;
        updateHUD(sectionEl, { ...payload, totalStages: construction.STAGES.length });
        updateStageTimeline(sectionEl, payload.stageIndex);
      }, 0);
    }
  });
  uiLoader.setProgress(70);

  const house = buildHouse(core, construction);
  uiLoader.setProgress(80);

  const walkthrough = buildWalkthrough(core, sectionEl);
  uiLoader.setProgress(88);

  const hotspots = buildHotspots(core, sectionEl);
  hotspots.setVisible(false);

  // Phase E: modes
  const modes = buildModes(core, sectionEl);

  let unloadStarted = false;
  core.onUpdate(() => {
    if (!unloadStarted && arrival.state.arrived) {
      unloadStarted = true;
      unload.startUnload('bricks');
      if (audio.state.enabled) audio.playIdle();
    }
    if (unload.isDone()) hotspots.setVisible(true);
  });

  let houseShown = false;
  core.onUpdate(() => {
    const p = construction.getOverallProgress();
    if (!houseShown && p >= 0.985) {
      houseShown = true;
      house.showFinished();
      sectionEl.classList.add('is-finished-house');
    } else if (houseShown && p < 0.96) {
      houseShown = false;
      house.showConstruction();
      house.resetClip();
      sectionEl.classList.remove('is-finished-house');
    }
  });

  sectionEl.querySelectorAll('[data-jmd3d-daymode]').forEach((btn) => {
    btn.setAttribute('aria-pressed', btn.classList.contains('is-active') ? 'true' : 'false');
    btn.addEventListener('click', () => {
      const mode = btn.dataset.jmd3dDaymode;
      house.setDayMode(mode);
      sectionEl.querySelectorAll('[data-jmd3d-daymode]').forEach(b => {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
    });
  });

  const baSlider = sectionEl.querySelector('#jmd3dBeforeAfter');
  if (baSlider) {
    baSlider.addEventListener('input', () => {
      house.setBeforeAfter(parseFloat(baSlider.value));
    });
    baSlider.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
        baSlider.value = Math.min(1, parseFloat(baSlider.value) + 0.05);
        baSlider.dispatchEvent(new Event('input'));
        e.preventDefault();
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
        baSlider.value = Math.max(0, parseFloat(baSlider.value) - 0.05);
        baSlider.dispatchEvent(new Event('input'));
        e.preventDefault();
      }
    });
  }

  const walkBtn = sectionEl.querySelector('#jmd3dEnterWalkthrough');
  if (walkBtn) {
    walkBtn.addEventListener('click', () => {
      if (walkthrough.isActive()) return;
      if (!houseShown) {
        house.showFinished();
        houseShown = true;
        sectionEl.classList.add('is-finished-house');
      }
      walkthrough.enter('living');
    });
  }

  const finalCta = sectionEl.querySelector('#jmd3dFinalCta');
  if (finalCta) {
    finalCta.addEventListener('click', () => {
      const order = document.getElementById('order');
      if (order) order.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setTimeout(() => {
        const msg = 'Namaste!%20Mujhe%20apne%20ghar%20ke%20liye%20Building%20Material%20(Etta%2FBalu%2FGitti)%20ka%20rate%20aur%20hisaab%20chahiye.';
        window.open('https://wa.me/918292624319?text=' + msg, '_blank', 'noopener');
      }, 800);
    });
  }

  // Phase E: mode toggle buttons
  sectionEl.querySelectorAll('[data-jmd3d-mode]').forEach((btn) => {
    btn.setAttribute('aria-pressed', btn.classList.contains('is-active') ? 'true' : 'false');
    btn.addEventListener('click', () => {
      const mode = btn.dataset.jmd3dMode;
      modes.setMode(mode);
      sectionEl.querySelectorAll('[data-jmd3d-mode]').forEach(b => {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
    });
  });

  window.__JMD_3D__ = {
    core, arrival, unload, construction, house, walkthrough, hotspots, audio, modes,
    sectionEl,
    phase: 'e',
    replayUnload(material) {
      unload.reset();
      unloadStarted = false;
      hotspots.setVisible(false);
      if (arrival.state.arrived) { unload.startUnload(material); unloadStarted = true; }
    }
  };

  core.start();
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      uiLoader.setProgress(96);
      setTimeout(() => uiLoader.done(), 200);
    });
  });

  const visIO = observeVisibility(sectionEl, (visible) => {
    if (visible) core.start(); else core.stop();
  }, { rootMargin: '0px', threshold: 0.05 });

  const onVis = () => {
    if (document.hidden) core.stop();
    else if (sectionEl.getBoundingClientRect().top < window.innerHeight) core.start();
  };
  document.addEventListener('visibilitychange', onVis);

  const skipBtn = sectionEl.querySelector('.jmd3d-skip');
  const onSkip = () => {
    if (walkthrough.isActive()) walkthrough.exit();
    modes.dispose();
    audio.dispose();
    house.dispose();
    walkthrough.dispose();
    construction.dispose();
    unload.dispose();
    arrival.dispose();
    hotspots.dispose();
    core.dispose();
    visIO.disconnect();
    document.removeEventListener('visibilitychange', onVis);
    showPoster(sectionEl, 'skipped');
  };
  if (skipBtn) skipBtn.addEventListener('click', onSkip);
}

function boot() {
  const sectionEl = document.getElementById(SECTION_ID);
  if (!sectionEl) return;

  initSmoothScroll(document);
  initTextReveal(sectionEl);
  initCounters(document);
  sectionEl.querySelectorAll('.jmd3d-magnetic').forEach(initMagnetic);
  sectionEl.querySelectorAll('.jmd3d-tilt').forEach(initTilt);
  document.querySelectorAll('.product-card').forEach(initTilt);
  document.querySelectorAll('.hero-actions .btn').forEach(initMagnetic);
  const cursorCleanup = initCustomCursor(sectionEl);
  window.addEventListener('pagehide', () => cursorCleanup && cursorCleanup());

  if (prefersReducedMotion()) { showPoster(sectionEl, 'reduced-motion'); return; }
  if (!isWebGLAvailable())   { showPoster(sectionEl, 'no-webgl'); return; }

  let mounted = false;
  const io = observeVisibility(sectionEl, (visible) => {
    if (visible && !mounted) {
      mounted = true;
      io.disconnect();
      mount3D(sectionEl).catch((err) => {
        console.error('[JMD3D] mount failed:', err);
        showPoster(sectionEl, 'mount-error');
      });
    }
  }, { rootMargin: '400px', threshold: 0.01 });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}