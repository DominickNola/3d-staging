/**
 * Touch-First VJ HUD Controller for iPad & Desktop.
 *
 * Binds all live controls:
 *  - One-tap Venue Hot-Swap (Bunker <-> Terrace) + Instant / Beat-1 Swap Timing toggle
 *  - 5 Phrase-Locked Camera Presets + Auto-Cycle + Smooth/Cut toggle
 *  - Solo Hero JNCO Raver Kid vs 3-Raver Crew toggle
 *  - Lighting Intensity mode cycle
 *  - BPM -/+ and Beat 1 Snap + Live Beat LED strip
 *  - X-Ray Debug Overlay toggle + Live Airspace Clip badge & normalized cam coordinates
 */
export function createHUD(callbacks) {
  const el = {
    hudRoot: document.getElementById('hud-root'),
    topBar: document.getElementById('top-bar'),
    bottomDock: document.getElementById('bottom-dock'),
    venueName: document.getElementById('venue-name'),
    venueTagline: document.getElementById('venue-tagline'),
    barReadout: document.getElementById('bar-readout'),
    beatDots: [
      document.getElementById('beat-dot-0'),
      document.getElementById('beat-dot-1'),
      document.getElementById('beat-dot-2'),
      document.getElementById('beat-dot-3'),
    ],
    clipBadge: document.getElementById('clip-badge'),
    telemetryStrip: document.getElementById('telemetry-strip'),
    telemetryText: document.getElementById('telemetry-text'),
    btnSwapVenue: document.getElementById('btn-swap-venue'),
    swapBtnSub: document.getElementById('swap-btn-sub'),
    btnSwapMode: document.getElementById('btn-swap-mode'),
    btnDebug: document.getElementById('btn-debug'),
    btnHideHud: document.getElementById('btn-hide-hud'),
    btnShowHud: document.getElementById('btn-show-hud'),
    camButtonsWrap: document.getElementById('cam-buttons'),
    btnLoopBars: document.getElementById('btn-loop-bars'),
    loopBarsLabel: document.getElementById('loop-bars-label'),
    btnAutoCam: document.getElementById('btn-auto-cam'),
    btnCamCut: document.getElementById('btn-cam-cut'),
    btnAim: document.getElementById('btn-aim'),
    aimLabel: document.getElementById('aim-label'),
    btnLane: document.getElementById('btn-lane'),
    laneLabel: document.getElementById('lane-label'),
    btnZoom: document.getElementById('btn-zoom'),
    zoomLabel: document.getElementById('zoom-label'),
    btnCrew: document.getElementById('btn-crew'),
    btnLights: document.getElementById('btn-lights'),
    btnBpmDown: document.getElementById('btn-bpm-down'),
    btnBpmUp: document.getElementById('btn-bpm-up'),
    bpmValue: document.getElementById('bpm-value'),
    btnBeatOne: document.getElementById('btn-beat-one'),
  };

  let hudHidden = false;
  const camBtnMap = new Map();

  // Build 5 camera preset buttons dynamically
  callbacks.presets.forEach((preset, idx) => {
    const btn = document.createElement('button');
    btn.className = 'pill-btn cam-pill';
    btn.type = 'button';
    btn.dataset.presetId = preset.id;
    btn.innerHTML = `<span class="key-hint">${idx + 1}</span><span>${preset.shortLabel}</span>`;
    btn.addEventListener('click', () => callbacks.onSelectCamera(idx));
    el.camButtonsWrap.appendChild(btn);
    camBtnMap.set(preset.id, btn);
  });

  // Wire button events
  el.btnSwapVenue.addEventListener('click', () => callbacks.onSwapVenue());
  el.btnSwapMode.addEventListener('click', () => callbacks.onToggleSwapMode());
  el.btnDebug.addEventListener('click', () => callbacks.onToggleDebug());
  el.btnLoopBars.addEventListener('click', () => callbacks.onCycleLoopBars());
  el.btnAutoCam.addEventListener('click', () => callbacks.onToggleAutoCam());
  el.btnCamCut.addEventListener('click', () => callbacks.onToggleCamCut());
  el.btnAim.addEventListener('click', () => callbacks.onCycleAim());
  el.btnLane.addEventListener('click', () => callbacks.onCycleLane());
  el.btnZoom.addEventListener('click', () => callbacks.onCycleZoom());
  el.btnCrew.addEventListener('click', () => callbacks.onToggleCrew());
  el.btnLights.addEventListener('click', () => callbacks.onCycleLights());
  el.btnBpmDown.addEventListener('click', () => callbacks.onChangeBpm(-2));
  el.btnBpmUp.addEventListener('click', () => callbacks.onChangeBpm(2));
  el.btnBeatOne.addEventListener('click', () => callbacks.onSnapBeatOne());

  function setHudHidden(hidden) {
    hudHidden = Boolean(hidden);
    el.topBar.classList.toggle('hud-hidden', hudHidden);
    el.bottomDock.classList.toggle('hud-hidden', hudHidden);
    el.telemetryStrip.classList.toggle('hud-hidden', hudHidden);
    el.btnShowHud.classList.toggle('visible', hudHidden);
  }

  el.btnHideHud.addEventListener('click', () => setHudHidden(true));
  el.btnShowHud.addEventListener('click', () => setHudHidden(false));

  function syncStaticState(state) {
    // Venue header & swap button
    el.venueName.textContent = state.venue.label.toUpperCase();
    el.venueTagline.textContent = state.venue.tagline;

    if (state.swapQueued) {
      el.btnSwapVenue.classList.add('queued');
      el.swapBtnSub.textContent = `QUEUED → BEAT 1 (${state.nextVenue.shortLabel})`;
    } else {
      el.btnSwapVenue.classList.remove('queued');
      el.swapBtnSub.textContent = `NEXT: ${state.nextVenue.shortLabel}`;
    }

    // Swap timing toggle (INSTANT vs BEAT 1)
    el.btnSwapMode.textContent = state.swapMode === 'BEAT_1' ? 'SWAP: BEAT 1' : 'SWAP: INSTANT';
    el.btnSwapMode.classList.toggle('active-gold', state.swapMode === 'BEAT_1');

    // Active camera preset pill
    for (const [id, btn] of camBtnMap.entries()) {
      btn.classList.toggle('active', id === state.activePreset.id);
    }

    // Beat-centric Loop Bars pill (8B -> 16B -> 32B -> 4B)
    el.loopBarsLabel.textContent = `LOOP: ${state.loopBars}B`;
    el.btnLoopBars.classList.toggle('active-gold', state.loopBars !== 8);

    // Director Focus (AIM: AUTO / RAVER / BOOTH)
    el.aimLabel.textContent = `AIM: ${state.aimMode}`;
    el.btnAim.classList.toggle('active', state.aimMode !== 'AUTO');

    // Elevation Trim (LANE: AUTO / LOW / HIGH)
    el.laneLabel.textContent = `LANE: ${state.laneMode}`;
    el.btnLane.classList.toggle('active-magenta', state.laneMode === 'HIGH');
    el.btnLane.classList.toggle('active', state.laneMode === 'LOW');

    // Distance Trim (ZOOM: MED / TIGHT / WIDE)
    el.zoomLabel.textContent = `ZOOM: ${state.zoomMode}`;
    el.btnZoom.classList.toggle('active-gold', state.zoomMode !== 'MED');

    // Auto-cycle & Smooth/Cut
    el.btnAutoCam.classList.toggle('active-magenta', state.autoCycle);
    el.btnAutoCam.textContent = state.autoCycle ? 'AUTO: ON' : 'AUTO: OFF';
    el.btnCamCut.textContent = state.cutMode ? 'SWITCH: CUT' : 'SWITCH: GLIDE';
    el.btnCamCut.classList.toggle('active', state.cutMode);

    // Crew & Lights & Debug
    el.btnCrew.textContent = state.crewMode === 'CREW' ? 'CAST: CREW (3)' : 'CAST: HERO JNCO';
    el.btnCrew.classList.toggle('active', state.crewMode === 'CREW');

    el.btnLights.textContent = `LIGHTS: ${state.lightsMode}`;
    el.btnLights.classList.toggle('active-magenta', state.lightsMode === 'STROBE');

    el.btnDebug.classList.toggle('active-cyan', state.debugVisible);
    el.telemetryStrip.classList.toggle('active', state.debugVisible);

    // Airspace clip status badge
    const clipCount = state.clips.length;
    if (clipCount === 0) {
      el.clipBadge.textContent = 'AIRSPACE CLEAR · 0 CLIPS';
      el.clipBadge.classList.remove('alert');
      el.clipBadge.classList.add('clear');
    } else {
      const names = state.clips.map((c) => c.meshName).slice(0, 2).join(', ');
      el.clipBadge.textContent = `CLIP ALERT (${clipCount}): ${names}`;
      el.clipBadge.classList.remove('clear');
      el.clipBadge.classList.add('alert');
    }

    el.bpmValue.textContent = `${state.bpm}`;
  }

  let lastBeatUi = -1;
  let lastBarUi = -1;

  function updateLive(clockState, camReport, debugVisible) {
    if (clockState.beatInBar !== lastBeatUi || clockState.totalBars !== lastBarUi) {
      lastBeatUi = clockState.beatInBar;
      lastBarUi = clockState.totalBars;
      el.barReadout.textContent = `BAR ${String(clockState.totalBars + 1).padStart(2, '0')} · B${clockState.beatInBar + 1}`;
      el.beatDots.forEach((dot, i) => {
        dot.classList.toggle('lit', i === clockState.beatInBar);
        dot.classList.toggle('downbeat', i === 0 && clockState.beatInBar === 0);
      });
    }

    if (debugVisible) {
      const p = camReport.normalizedPos;
      el.telemetryText.textContent =
        `CAM: ${camReport.preset.id} · LOOP ${camReport.loopBars}B · ` +
        `AIM ${camReport.aimMode} · LANE ${camReport.laneMode} · ${camReport.zoomMode} · ` +
        `NORM (${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)})`;
    }
  }

  return {
    syncStaticState,
    updateLive,
    toggleHidden: () => setHudHidden(!hudHidden),
  };
}
