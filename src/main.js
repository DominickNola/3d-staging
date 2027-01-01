import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { createStageClock } from './clock.js?v=6';
import { createCameraRig } from './cameraRig.js?v=6';
import { createLightingRig } from './lightingRig.js?v=6';
import { createStageCast } from './characters/raverKid.js?v=8';
import { createBunkerVenue } from './venues/bunkerVenue.js?v=6';
import { createTerraceVenue } from './venues/terraceVenue.js?v=6';
import { createNikkiBeachVenue } from './venues/nikkiBeachVenue.js?v=6';
import { createDebugOverlay } from './debugOverlay.js?v=6';
import { createHUD } from './hud.js?v=6';

// ============================================================================
// 1. RENDERER, SCENE, CAMERA & BLOOM POST-PROCESSING
// ============================================================================
const canvasHost = document.getElementById('stage-canvas-host');
const swapFlashEl = document.getElementById('swap-flash');

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
canvasHost.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.15, 240);

// Bloom pipeline (graceful fallback if WebGL context cannot create half-float composer)
let composer = null;
let bloomPass = null;
try {
  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.42,  // auto-adjusted per venue (0.42 night clubs, 0.16 bright daytime beach)
    0.55,
    0.68
  );
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());
} catch (err) {
  console.warn('Bloom composer fallback to direct WebGL renderer:', err);
  composer = null;
}

// ============================================================================
// 2. DECOUPLED 4-LAYER SOUNDSTAGE MODULES
// ============================================================================
const clock = createStageClock(124);
const cameraRig = createCameraRig(camera);
const lightingRig = createLightingRig();
const stageCast = createStageCast();
const debugOverlay = createDebugOverlay(cameraRig);

// Pre-build all venues and keep them mounted in the scene graph
// (swapping flips .visible with zero teardown, zero allocations, and pre-compiled shaders!)
const venues = [
  createBunkerVenue(),
  createTerraceVenue(),
  createNikkiBeachVenue(),
];

const venueHost = new THREE.Group();
venueHost.name = 'ActiveVenueHost';
for (const v of venues) {
  v.root.visible = true;
  venueHost.add(v.root);
}
scene.add(venueHost);
scene.add(lightingRig.root);
scene.add(stageCast.root);
scene.add(debugOverlay.root);

// Warm up lighting pool, cache clearance validation, and pre-compile ALL venue shaders once at boot!
lightingRig.mountToVenue(venues[0].anchors, venues[0].palette, false);
stageCast.mountToVenue(venues[0].anchors);
for (const v of venues) {
  debugOverlay.preValidateVenue(v, true);
}
renderer.compile(scene, camera);

const appState = {
  venueIndex: 0,
  swapMode: 'INSTANT', // 'INSTANT' | 'BEAT_1'
  swapQueued: false,
};

function getActiveVenue() {
  return venues[appState.venueIndex];
}

function getNextVenue() {
  return venues[(appState.venueIndex + 1) % venues.length];
}

function triggerSwapFlash() {
  swapFlashEl.classList.remove('flash');
  // Force reflow so rapid swaps re-trigger cleanly
  void swapFlashEl.offsetWidth;
  swapFlashEl.classList.add('flash');
}

/**
 * Hot-swap the active club inside the shared soundstage box with zero allocations:
 * flips .visible, adjusts night/day bloom & exposure, repositions pooled lights/cast,
 * and uses cached clearance data.
 */
function mountVenue(index, withFlash = false) {
  appState.venueIndex = ((index % venues.length) + venues.length) % venues.length;
  appState.swapQueued = false;

  for (let i = 0; i < venues.length; i++) {
    venues[i].root.visible = i === appState.venueIndex;
  }

  const venue = getActiveVenue();
  scene.background = venue.environment.background;
  scene.fog = venue.environment.fog;

  // Seamless night-club <-> daytime-beach exposure & bloom shift
  renderer.toneMappingExposure = venue.environment.exposure ?? 1.12;
  if (bloomPass) {
    bloomPass.strength = venue.environment.bloomStrength ?? 0.42;
  }

  // Remount independent layers onto the new venue's normalized anchors & sockets
  lightingRig.mountToVenue(venue.anchors, venue.palette, Boolean(venue.environment.isDaytime));
  stageCast.mountToVenue(venue.anchors);
  debugOverlay.syncToVenue(venue);

  if (withFlash) {
    triggerSwapFlash();
  }
  syncHud();
}

function requestVenueSwap() {
  if (appState.swapMode === 'BEAT_1') {
    appState.swapQueued = !appState.swapQueued;
    syncHud();
  } else {
    mountVenue(appState.venueIndex + 1, true);
  }
}

function refreshRailsAndHud() {
  // Rebuild X-Ray rail splines live (only builds meshes if X-Ray is visible!)
  debugOverlay.syncToVenue(getActiveVenue());
  syncHud();
}

// ============================================================================
// 3. TOUCH-FIRST VJ HUD & KEYBOARD SHORTCUTS
// ============================================================================
const hud = createHUD({
  presets: cameraRig.presets,
  onSwapVenue: () => requestVenueSwap(),
  onToggleSwapMode: () => {
    appState.swapMode = appState.swapMode === 'INSTANT' ? 'BEAT_1' : 'INSTANT';
    if (appState.swapMode === 'INSTANT' && appState.swapQueued) {
      mountVenue(appState.venueIndex + 1, true);
      return;
    }
    syncHud();
  },
  onSelectCamera: (idx) => {
    cameraRig.setPresetByIndex(idx);
    syncHud();
  },
  onCycleLoopBars: () => {
    cameraRig.cycleLoopBars();
    syncHud();
  },
  onToggleAutoCam: () => {
    cameraRig.state.autoCycle = !cameraRig.state.autoCycle;
    syncHud();
  },
  onToggleCamCut: () => {
    cameraRig.state.cutMode = !cameraRig.state.cutMode;
    syncHud();
  },
  onCycleAim: () => {
    cameraRig.cycleAimMode();
    refreshRailsAndHud();
  },
  onCycleLane: () => {
    cameraRig.cycleLaneMode();
    refreshRailsAndHud();
  },
  onCycleZoom: () => {
    cameraRig.cycleZoomMode();
    refreshRailsAndHud();
  },
  onToggleCrew: () => {
    stageCast.toggleCrewMode();
    syncHud();
  },
  onCycleLights: () => {
    lightingRig.cycleIntensity();
    syncHud();
  },
  onToggleDebug: () => {
    debugOverlay.toggle();
    syncHud();
  },
  onChangeBpm: (delta) => {
    clock.changeBPM(delta);
    syncHud();
  },
  onSnapBeatOne: () => {
    clock.snapToBeatOne();
    cameraRig.resetPhase();
    if (appState.swapQueued) {
      mountVenue(appState.venueIndex + 1, true);
    } else {
      syncHud();
    }
  },
});

function syncHud() {
  hud.syncStaticState({
    venue: getActiveVenue(),
    nextVenue: getNextVenue(),
    swapMode: appState.swapMode,
    swapQueued: appState.swapQueued,
    activePreset: cameraRig.getActivePreset(),
    loopBars: cameraRig.state.loopBars,
    aimMode: cameraRig.state.aimMode,
    laneMode: cameraRig.state.laneMode,
    zoomMode: cameraRig.state.zoomMode,
    autoCycle: cameraRig.state.autoCycle,
    cutMode: cameraRig.state.cutMode,
    crewMode: stageCast.state.crewMode,
    lightsMode: lightingRig.state.intensityMode,
    debugVisible: debugOverlay.isVisible(),
    clips: debugOverlay.getClips(),
    bpm: clock.state.bpm,
  });
}

// Mount initial venue (Concrete Bunker)
mountVenue(0, false);

// Keyboard hotkeys for desktop / iPad keyboard users
window.addEventListener('keydown', (e) => {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  const k = e.key.toLowerCase();

  if (k === 'v') {
    requestVenueSwap();
  } else if (k === 'q') {
    appState.swapMode = appState.swapMode === 'INSTANT' ? 'BEAT_1' : 'INSTANT';
    syncHud();
  } else if (k === 'd') {
    debugOverlay.toggle();
    syncHud();
  } else if (k === 'c') {
    cameraRig.cycleNext();
    syncHud();
  } else if (k === 'l') {
    cameraRig.cycleLoopBars();
    syncHud();
  } else if (k === 'f') {
    cameraRig.cycleAimMode();
    refreshRailsAndHud();
  } else if (k === 'e') {
    cameraRig.cycleLaneMode();
    refreshRailsAndHud();
  } else if (k === 'z') {
    cameraRig.cycleZoomMode();
    refreshRailsAndHud();
  } else if (k === 'a') {
    cameraRig.state.autoCycle = !cameraRig.state.autoCycle;
    syncHud();
  } else if (k === 'h') {
    hud.toggleHidden();
  } else if (k === ' ') {
    e.preventDefault();
    clock.snapToBeatOne();
    cameraRig.resetPhase();
    if (appState.swapQueued) mountVenue(appState.venueIndex + 1, true);
  } else if (k >= '1' && k <= '5') {
    cameraRig.setPresetByIndex(Number(k) - 1);
    syncHud();
  }
});

// Responsive resize for iPad rotation & desktop window resize
window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  if (composer) {
    composer.setSize(w, h);
  }
  if (bloomPass) {
    bloomPass.resolution.set(w, h);
  }
});

// Expose clean debug / external automation hook
window.StagingAPI = {
  swapVenue: () => requestVenueSwap(),
  setVenue: (id) => {
    const idx = venues.findIndex((v) => v.id === id);
    if (idx >= 0) mountVenue(idx, true);
  },
  setCamera: (id) => {
    cameraRig.setPresetById(id, true);
    syncHud();
  },
  cycleLoopBars: () => {
    cameraRig.cycleLoopBars();
    syncHud();
  },
  setLoopBars: (bars) => {
    cameraRig.setLoopBars(bars);
    syncHud();
  },
  setAim: (mode) => {
    cameraRig.setAimMode(mode);
    refreshRailsAndHud();
  },
  setLane: (mode) => {
    cameraRig.setLaneMode(mode);
    refreshRailsAndHud();
  },
  setZoom: (mode) => {
    cameraRig.setZoomMode(mode);
    refreshRailsAndHud();
  },
  setDebug: (v) => {
    debugOverlay.setVisible(v);
    syncHud();
  },
  setCrewMode: (mode) => {
    if (stageCast.state.crewMode !== mode) stageCast.toggleCrewMode();
    syncHud();
  },
  setSwapMode: (mode) => {
    appState.swapMode = mode === 'BEAT_1' ? 'BEAT_1' : 'INSTANT';
    syncHud();
  },
  getStatus: () => ({
    venue: getActiveVenue().id,
    camera: cameraRig.getActivePreset().id,
    loopBars: cameraRig.state.loopBars,
    aimMode: cameraRig.state.aimMode,
    laneMode: cameraRig.state.laneMode,
    zoomMode: cameraRig.state.zoomMode,
    swapMode: appState.swapMode,
    swapQueued: appState.swapQueued,
    debugVisible: debugOverlay.isVisible(),
    clipCount: debugOverlay.getClips().length,
    bpm: clock.state.bpm,
  }),
};

// ============================================================================
// 4. MAIN ANIMATION LOOP
// ============================================================================
let lastNow = performance.now();
let lastPresetId = cameraRig.getActivePreset().id;

function animate(now) {
  requestAnimationFrame(animate);

  const dt = Math.min(0.1, Math.max(0.001, (now - lastNow) / 1000));
  lastNow = now;

  const clockState = clock.tick(now);

  // Execute queued Beat-1 venue hot-swap cleanly on the bar downbeat!
  if (appState.swapQueued && clockState.barChanged) {
    mountVenue(appState.venueIndex + 1, true);
  }

  const venue = getActiveVenue();
  venue.update(clockState);
  lightingRig.update(clockState);
  stageCast.update(clockState);

  const camReport = cameraRig.update(clockState, venue.anchors, dt);
  if (camReport.preset.id !== lastPresetId) {
    lastPresetId = camReport.preset.id;
    syncHud();
  }

  debugOverlay.update(camReport, clockState);
  hud.updateLive(clockState, camReport, debugOverlay.isVisible());

  if (composer) {
    composer.render();
  } else {
    renderer.render(scene, camera);
  }
}

requestAnimationFrame(animate);
