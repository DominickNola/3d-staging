/**
 * 3D Staging — Touring-Grade Character, Motion & Stage-Headroom Limit Test
 * Isolated test harness on Three.js 0.186.1 (zero edits to live 3d-staging build).
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { HEAD, ARMS, LEGS } from './motionEngine.js?v=5';
import { GPUCrowdEngine } from './crowdEngine.js?v=6';
import { StageRigManager } from './tierLoader.js?v=5';
import { StageFXRig } from './stageFx.js?v=5';
import { CameraStressRig } from './cameraStress.js?v=5';
import { RigTelemetry } from './telemetry.js?v=5';

const TIER_LABELS = {
  1: 'Light (~6k tris)',
  2: 'Standard PBR (~15k-25k)',
  3: 'Heavy Hero + DynamicBones',
  4: 'Max Photoreal .gvrm Splat',
};

const state = {
  tier: 2,
  tierLabel: TIER_LABELS[2],
  mainCount: 1,
  crowdCount: 0,
  djMode: 'PBR_GLB',
  fullFx: false,
  camMode: 'STATIC',
  resMode: 'iPad', // iPad | 1x DPR | 1080p | 4K
  bpm: 124,
  moveKey: 'groove',
  layerMask: HEAD | ARMS | LEGS,
  layerLabel: 'HEAD+ARMS+LEGS',
};

// ============================================================================
// 1. WEBGL2 RENDERER, SCENE, CAMERA & HDR BLOOM COMPOSER
// ============================================================================
const canvasHost = document.getElementById('canvas-host');
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.04;
renderer.info.autoReset = false;
renderer.domElement.style.width = '100%';
renderer.domElement.style.height = '100%';
renderer.domElement.style.display = 'block';
canvasHost.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 160);

let composer = null;
let bloomPass = null;
try {
  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.22, 0.40, 0.96);
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());
} catch (err) {
  console.warn('EffectComposer unavailable, direct render fallback:', err);
  composer = null;
}

// ============================================================================
// 2. RESOLUTION TARGET CONTROLLER (TRUE DRAWING-BUFFER SCALING)
// ============================================================================
function applyResolution(mode = state.resMode) {
  state.resMode = mode;
  const vw = Math.max(320, window.innerWidth);
  const vh = Math.max(240, window.innerHeight);

  let bufW = vw;
  let bufH = vh;
  let dpr = 1;

  if (mode === 'iPad') {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    bufW = vw;
    bufH = vh;
    renderer.setPixelRatio(dpr);
    renderer.setSize(bufW, bufH, false);
    camera.aspect = vw / vh;
  } else if (mode === '1x DPR') {
    renderer.setPixelRatio(1);
    renderer.setSize(vw, vh, false);
    camera.aspect = vw / vh;
  } else if (mode === '1080p') {
    renderer.setPixelRatio(1);
    renderer.setSize(1920, 1080, false);
    camera.aspect = 16 / 9;
  } else if (mode === '4K') {
    renderer.setPixelRatio(1);
    renderer.setSize(3840, 2160, false);
    camera.aspect = 16 / 9;
  }

  camera.updateProjectionMatrix();
  if (composer) {
    composer.setPixelRatio(mode === 'iPad' ? Math.min(window.devicePixelRatio || 1, 2) : 1);
    composer.setSize(
      mode === '4K' ? 3840 : mode === '1080p' ? 1920 : vw,
      mode === '4K' ? 2160 : mode === '1080p' ? 1080 : vh
    );
  }
}

window.addEventListener('resize', () => applyResolution(state.resMode));
applyResolution('iPad');

// ============================================================================
// 3. CORE TEST MODULES
// ============================================================================
const statusPill = document.getElementById('status-pill');
function setStatus(msg) {
  statusPill.textContent = msg;
  statusPill.classList.toggle('busy', msg !== 'Ready' && !msg.startsWith('Tier 4 Splat Active'));
}

const stageFx = new StageFXRig(scene, renderer);
const cameraRig = new CameraStressRig(camera, renderer.domElement);
const telemetry = new RigTelemetry(renderer);
const crowdEngine = new GPUCrowdEngine(scene);
const rigManager = new StageRigManager(scene, renderer, setStatus);

// Expose clean debug handle for automated inspection
window.__RIG_TEST__ = { state, rigManager, crowdEngine, stageFx, cameraRig, telemetry, renderer };

// ============================================================================
// 4. BPM CLOCK + BEAT INDICATOR
// ============================================================================
let beatAccumulator = 0;
let beatIndex = 0;
const beatDots = [0, 1, 2, 3].map((i) => document.getElementById(`bdot-${i}`));

function updateBeatDots(idx) {
  const b = idx % 4;
  beatDots.forEach((d, i) => d.classList.toggle('on', i === b));
}

// ============================================================================
// 5. UI WIRING (ALL 5 AXES + SOAK + BENCHMARK COPY)
// ============================================================================
const toastEl = document.getElementById('toast');
let toastTimer = null;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
}

function wireGroup(selector, onPick) {
  const buttons = Array.from(document.querySelectorAll(selector));
  buttons.forEach((btn) => {
    btn.addEventListener('click', async () => {
      buttons.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      try {
        await onPick(btn.dataset.val, btn);
      } catch (err) {
        console.error('Rig test action failed:', err);
        setStatus(`Load error: ${err?.message || err}`);
      }
    });
  });
}

// Axis 1: Character Complexity Tier
wireGroup('[data-group="tier"]', async (val) => {
  const tier = Number(val);
  state.tier = tier;
  state.tierLabel = TIER_LABELS[tier];
  telemetry.resetStats();
  await rigManager.rebuildMainDancers({ tier, count: state.mainCount });
});

// Axis 2A: Main Dancers Count
wireGroup('[data-group="main"]', async (val) => {
  const count = Number(val);
  state.mainCount = count;
  telemetry.resetStats();
  await rigManager.rebuildMainDancers({ tier: state.tier, count });
});

// Axis 2B: GPU Crowd Count
wireGroup('[data-group="crowd"]', async (val) => {
  const count = Number(val);
  state.crowdCount = count;
  telemetry.resetStats();
  if (count > 0 && !crowdEngine.loaded) setStatus('Loading GPU crowd silhouettes...');
  await crowdEngine.setCount(count);
  setStatus('Ready');
});

// Axis 3: Tight-Cam DJ Close-Up Modes
wireGroup('[data-group="dj"]', async (val) => {
  state.djMode = val;
  telemetry.resetStats();
  await rigManager.setDJMode(val);
  // Auto-frame BOOTH TIGHT if user is inspecting DJ modes from STATIC
  if (state.camMode === 'STATIC') {
    setCamMode('BOOTH TIGHT');
  }
});

// Axis 4A: Stage FX (BARE vs FULL STAGE FX)
wireGroup('[data-group="fx"]', (val) => {
  const full = val === 'FULL';
  state.fullFx = full;
  stageFx.setFullFx(full);
  rigManager.setFullStageFx(full);
  telemetry.resetStats();
});

// Axis 4B: Camera Stress Modes
function setCamMode(mode) {
  state.camMode = mode;
  cameraRig.setMode(mode);
  document.querySelectorAll('[data-group="cam"]').forEach((b) => {
    b.classList.toggle('active', b.dataset.val === mode);
  });
}
wireGroup('[data-group="cam"]', (val) => {
  setCamMode(val);
  telemetry.resetStats();
});

// Axis 4C: Output Resolution Target
wireGroup('[data-group="res"]', (val) => {
  applyResolution(val);
  telemetry.resetStats();
});

// Axis 5A: BPM Scaling (115 / 124 / 140)
wireGroup('[data-group="bpm"]', (val) => {
  state.bpm = Number(val);
  rigManager.setBpm(state.bpm);
  crowdEngine.setBpm(state.bpm);
});

// Axis 5B: Body-Layering Toggles (HEAD / ARMS / LEGS)
const layerButtons = Array.from(document.querySelectorAll('[data-layer]'));
function syncLayerMask() {
  let mask = 0;
  const labels = [];
  for (const btn of layerButtons) {
    if (btn.classList.contains('active')) {
      const bit = Number(btn.dataset.layer);
      mask |= bit;
      labels.push(btn.textContent.trim());
    }
  }
  if (mask === 0) {
    // Keep at least all active if user unchecks last layer
    layerButtons.forEach((b) => b.classList.add('active'));
    mask = HEAD | ARMS | LEGS;
    labels.push('HEAD', 'ARMS', 'LEGS');
  }
  state.layerMask = mask;
  state.layerLabel = labels.join('+');
  rigManager.setLayerMask(mask);
}
layerButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    btn.classList.toggle('active');
    syncLayerMask();
  });
});

// Axis 5C: Beat-Locked Transitions (DROP / BEAT 1)
const btnDrop = document.getElementById('btn-drop');
btnDrop.addEventListener('click', () => {
  const next = rigManager.triggerDropTransition();
  state.moveKey = next;
  crowdEngine.setMoveMode(next);
  btnDrop.textContent = `MOVE: ${next.toUpperCase()} →`;
  showToast(`CROSSFADE → ${next.toUpperCase()} (0.32s)`);
});

document.getElementById('btn-beat1').addEventListener('click', () => {
  beatAccumulator = 0;
  beatIndex = 0;
  updateBeatDots(0);
  rigManager.snapBeatOne();
  showToast('SNAPPED TO BEAT 1');
});

// Soak Timer & Benchmark Report Copy
const btnSoak = document.getElementById('btn-soak');
btnSoak.addEventListener('click', () => {
  if (telemetry.soakActive) {
    telemetry.stopSoak();
    btnSoak.textContent = 'START 2M SOAK';
    btnSoak.classList.remove('active');
  } else {
    telemetry.startSoak();
    btnSoak.textContent = 'STOP SOAK';
    btnSoak.classList.add('active');
    showToast('2-MIN THERMAL SOAK STARTED');
  }
});

document.getElementById('btn-copy-report').addEventListener('click', async () => {
  const metrics = telemetry.getMetrics({
    activeTriangles: rigManager.getActiveTriangles() + crowdEngine.getActiveTriangles(),
    activeSplats: rigManager.getActiveSplats(),
  });
  const text = telemetry.formatReport(state, metrics);
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
  }
  showToast('BENCHMARK REPORT COPIED ✓');
});

// Hide/Show Control Dock for clean visual inspection (telemetry stays always visible!)
const dockEl = document.getElementById('control-dock');
const btnToggleDock = document.getElementById('btn-toggle-dock');
btnToggleDock.addEventListener('click', () => {
  const hidden = dockEl.classList.toggle('collapsed');
  btnToggleDock.textContent = hidden ? 'SHOW CONTROLS' : 'HIDE CONTROLS';
});

// ============================================================================
// 6. TELEMETRY DOM BINDINGS
// ============================================================================
const tEl = {
  fps: document.getElementById('t-fps'),
  avg: document.getElementById('t-avg'),
  low: document.getElementById('t-low'),
  spike: document.getElementById('t-spike'),
  ft: document.getElementById('t-ft'),
  draws: document.getElementById('t-draws'),
  tris: document.getElementById('t-tris'),
  splats: document.getElementById('t-splats'),
  mem: document.getElementById('t-mem'),
  res: document.getElementById('t-res'),
  soak: document.getElementById('t-soak'),
};

function formatCompact(n) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(n);
}

let lastHudPaint = 0;
function paintTelemetry(now) {
  if (now - lastHudPaint < 160) return;
  lastHudPaint = now;

  const m = telemetry.getMetrics({
    activeTriangles: rigManager.getActiveTriangles() + crowdEngine.getActiveTriangles(),
    activeSplats: rigManager.getActiveSplats(),
  });

  tEl.fps.textContent = m.curFps;
  tEl.fps.className = 't-val ' + (m.avgFps >= 52 ? 'ok' : m.avgFps >= 30 ? 'warn' : 'bad');
  tEl.avg.textContent = m.avgFps.toFixed(1);
  tEl.low.textContent = m.onePctLowFps.toFixed(1);
  tEl.spike.textContent = `${m.worstSpikeMs.toFixed(1)}ms`;
  tEl.ft.textContent = `${m.frameTimeMs.toFixed(1)}ms`;
  tEl.draws.textContent = m.drawCalls;
  tEl.tris.textContent = formatCompact(m.renderedTris);
  tEl.splats.textContent = formatCompact(m.activeSplats);
  tEl.mem.textContent = `${m.textures}T/${m.geometries}G${m.jsHeapMb !== null ? `/${m.jsHeapMb}M` : ''}`;
  tEl.res.textContent = `${m.bufferW}×${m.bufferH}`;

  if (m.soakActive || m.soakDone) {
    const s = Math.floor(m.soakElapsed);
    const mm = String(Math.floor(s / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    const drift = m.soakDeltaPct !== null ? ` (${m.soakDeltaPct > 0 ? '+' : ''}${m.soakDeltaPct}%)` : '';
    tEl.soak.textContent = `${mm}:${ss}/02:00${drift}`;
    if (m.soakDone && btnSoak.classList.contains('active')) {
      btnSoak.textContent = 'SOAK DONE ✓';
      btnSoak.classList.remove('active');
    }
  } else {
    tEl.soak.textContent = 'IDLE';
  }
}

// ============================================================================
// 7. MAIN RENDER LOOP & INITIAL BOOT
// ============================================================================
let lastTime = performance.now();

function animate(now) {
  requestAnimationFrame(animate);
  const rawMs = now - lastTime;
  lastTime = now;
  const dt = Math.min(rawMs / 1000, 0.1);

  telemetry.recordFrame(rawMs);

  // Advance BPM beat clock
  const beatDur = 60 / state.bpm;
  beatAccumulator += dt;
  while (beatAccumulator >= beatDur) {
    beatAccumulator -= beatDur;
    beatIndex += 1;
    updateBeatDots(beatIndex);
  }
  const beatPhase = beatAccumulator / beatDur;

  rigManager.update(dt, beatPhase);
  crowdEngine.update(dt);
  stageFx.update(dt, beatPhase, beatIndex);
  cameraRig.update(dt, beatIndex);

  // Reset once per frame so EffectComposer multi-pass draws/tris accumulate accurately!
  renderer.info.reset();
  if (state.fullFx && composer && !rigManager.hasActiveSplats()) {
    composer.render();
  } else {
    renderer.render(scene, camera);
  }

  paintTelemetry(now);
}

function syncActivePill(group, val) {
  document.querySelectorAll(`[data-group="${group}"]`).forEach((b) => {
    b.classList.toggle('active', b.dataset.val === String(val));
  });
}

async function boot() {
  // Optional URL query presets (e.g. ?tier=4&main=1&crowd=20&fx=FULL&dj=RIM_SILHOUETTE&cam=BOOTH%20TIGHT)
  const q = new URLSearchParams(location.search);
  if (q.has('tier')) {
    const t = Math.min(4, Math.max(1, Number(q.get('tier')) || 2));
    state.tier = t;
    state.tierLabel = TIER_LABELS[t];
    syncActivePill('tier', t);
  }
  if (q.has('main')) {
    state.mainCount = Number(q.get('main')) || 0;
    syncActivePill('main', state.mainCount);
  }
  if (q.has('crowd')) {
    state.crowdCount = Number(q.get('crowd')) || 0;
    syncActivePill('crowd', state.crowdCount);
  }
  if (q.has('dj')) {
    state.djMode = q.get('dj');
    syncActivePill('dj', state.djMode);
  }
  if (q.get('fx') === 'FULL' || q.get('fx') === '1') {
    state.fullFx = true;
    stageFx.setFullFx(true);
    rigManager.setFullStageFx(true);
    syncActivePill('fx', 'FULL');
  }
  if (q.has('cam')) {
    setCamMode(q.get('cam'));
  }

  try {
    setStatus(`Booting Tier ${state.tier} + Booth DJ...`);
    await rigManager.rebuildMainDancers({ tier: state.tier, count: state.mainCount });
    await rigManager.setDJMode(state.djMode);
    if (state.crowdCount > 0) {
      setStatus(`Loading ${state.crowdCount} GPU crowd silhouettes...`);
      await crowdEngine.setCount(state.crowdCount);
    }
    setStatus('Ready');
  } catch (err) {
    console.error('Boot error:', err);
    setStatus(`Load error: ${err?.message || err}`);
  }
  lastTime = performance.now();
  requestAnimationFrame(animate);
}

boot();
