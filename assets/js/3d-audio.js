// ==========================================================================
// JAI MATA DI — 3D AUDIO (Phase D)
// Muted by default. User opts in via a toggle. Silent placeholders until
// real OGG files are added to assets/3d/audio/.
// ==========================================================================
export function buildAudio(sectionEl) {
  const state = { enabled: false, idle: null, horn: null, hydraulic: null };
  const files = {
    idle:      'assets/3d/audio/truck_idle.ogg',
    horn:      'assets/3d/audio/truck_horn.ogg',
    hydraulic: 'assets/3d/audio/tipper_hydraulic.ogg'
  };

  function make(url, loop = false) {
    const a = new Audio();
    a.preload = 'none';
    a.loop = loop;
    a.src = url;
    a.addEventListener('error', () => { /* silent placeholder — no error thrown */ });
    return a;
  }
  state.idle      = make(files.idle, true);
  state.horn      = make(files.horn, false);
  state.hydraulic = make(files.hydraulic, false);

  // Toggle button (injected into the section)
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'jmd3d-audio-toggle';
  btn.setAttribute('aria-label', 'Toggle 3D audio');
  btn.setAttribute('aria-pressed', 'false');
  btn.innerHTML = '<span aria-hidden="true">🔇</span> Sound';
  sectionEl.appendChild(btn);

  function updateBtn() {
    btn.setAttribute('aria-pressed', state.enabled ? 'true' : 'false');
    btn.innerHTML = state.enabled
      ? '<span aria-hidden="true">🔊</span> Sound'
      : '<span aria-hidden="true">🔇</span> Sound';
    btn.classList.toggle('is-on', state.enabled);
  }

  function setEnabled(on) {
    state.enabled = !!on;
    if (!state.enabled) {
      try { state.idle.pause(); } catch (e) {}
    }
    updateBtn();
  }

  btn.addEventListener('click', () => setEnabled(!state.enabled));

  return {
    btn,
    state,
    setEnabled,
    playIdle() { if (state.enabled) state.idle.play().catch(() => {}); },
    stopIdle() { try { state.idle.pause(); } catch (e) {} },
    playHorn() { if (state.enabled) { state.horn.currentTime = 0; state.horn.play().catch(() => {}); } },
    playHydraulic() { if (state.enabled) { state.hydraulic.currentTime = 0; state.hydraulic.play().catch(() => {}); } },
    dispose() { setEnabled(false); btn.remove(); }
  };
}