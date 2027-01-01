import * as THREE from 'three';
import { toWorld } from './stageSpace.js?v=3';

/**
 * Helper: cubic smoothstep easing for phrase ramps.
 */
function smoothstep(t) {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

/**
 * Helper: quintic smootherstep (zero velocity & zero acceleration at endpoints)
 * for ultra-silky camera-to-camera glides.
 */
function smootherstep(t) {
  const c = Math.max(0, Math.min(1, t));
  return c * c * c * (c * (c * 6 - 15) + 10);
}

/**
 * 5 Reusable, Phrase-Locked Camera Presets.
 *
 * All presets operate strictly in normalized stage space:
 *   - Low lane:  y ≈ 0.25 (0.20..0.30), within ±0.85 X/Z
 *   - High lane: y ≈ 0.78 (0.74..0.82), within ±0.85 X/Z
 *   - Vertical transitions stay inside the Central Atrium (±0.58 X/Z)
 */
export const CAMERA_PRESETS = [
  {
    id: 'BOOTH_PUSH',
    label: 'Booth Push',
    shortLabel: 'BOOTH',
    laneTag: 'LOW LANE (y≈0.25)',
    baseFov: 48,
    railColor: 0x00f0ff,
    evaluate(t, anchors) {
      const booth = anchors.DJ_BOOTH.pos;
      const floor = anchors.DANCE_FLOOR.pos;
      const push = t < 0.70
        ? smootherstep(t / 0.70)
        : 1.0 - smootherstep((t - 0.70) / 0.30);

      const nx = THREE.MathUtils.lerp(0.18, booth[0] - 0.06, push) + Math.sin(t * Math.PI * 2) * 0.07;
      const ny = THREE.MathUtils.lerp(0.26, 0.22, push) + Math.sin(t * Math.PI * 2) * 0.01;
      const nz = THREE.MathUtils.lerp(0.76, booth[2] + 0.44, push);

      const lookX = THREE.MathUtils.lerp(floor[0], booth[0], smoothstep(push * 1.15));
      const lookY = THREE.MathUtils.lerp(anchors.DANCE_FLOOR.heroY, anchors.DJ_BOOTH.lookY, push);
      const lookZ = THREE.MathUtils.lerp(floor[2], booth[2], push);

      return {
        pos: [nx, ny, nz],
        lookAt: [lookX, lookY, lookZ],
        roll: Math.sin(t * Math.PI * 2) * 0.018,
      };
    },
  },
  {
    id: 'PERIMETER_ORBIT',
    label: 'Perimeter Orbit',
    shortLabel: 'ORBIT',
    laneTag: 'HIGH LANE (y≈0.78)',
    baseFov: 52,
    railColor: 0xff3ee0,
    evaluate(t, anchors) {
      const angle = t * Math.PI * 2 + Math.PI * 0.25;
      const radius = 0.76;
      const nx = Math.sin(angle) * radius;
      const nz = Math.cos(angle) * radius;
      const ny = 0.78 + Math.sin(angle * 2) * 0.025;

      const booth = anchors.DJ_BOOTH.pos;
      const floor = anchors.DANCE_FLOOR.pos;
      const lookX = THREE.MathUtils.lerp(floor[0], booth[0], 0.28);
      const lookY = 0.14;
      const lookZ = THREE.MathUtils.lerp(floor[2], booth[2], 0.28);

      return {
        pos: [nx, ny, nz],
        lookAt: [lookX, lookY, lookZ],
        roll: 0,
      };
    },
  },
  {
    id: 'TRUSS_SWOOP',
    label: 'Truss Swoop',
    shortLabel: 'SWOOP',
    laneTag: 'HIGH ↔ LOW ATRIUM',
    baseFov: 54,
    railColor: 0xffe14d,
    evaluate(t, anchors) {
      const angle = t * Math.PI * 2;
      const floor = anchors.DANCE_FLOOR.pos;
      const booth = anchors.DJ_BOOTH.pos;

      const nx = Math.sin(angle) * 0.54;
      const nz = Math.cos(angle) * 0.48 + 0.06;
      const dive = 0.5 - 0.5 * Math.cos(angle);
      const ny = THREE.MathUtils.lerp(0.80, 0.23, smootherstep(dive));

      const lookX = floor[0] * 0.6;
      const lookY = THREE.MathUtils.lerp(0.12, 0.15, dive);
      const lookZ = THREE.MathUtils.lerp(floor[2], booth[2] * 0.55, 1.0 - dive * 0.65);

      return {
        pos: [nx, ny, nz],
        lookAt: [lookX, lookY, lookZ],
        roll: -Math.cos(angle) * 0.05,
      };
    },
  },
  {
    id: 'CROWD_GLIDE',
    label: 'Crowd Glide',
    shortLabel: 'CROWD',
    laneTag: 'LOW LANE (y≈0.25)',
    baseFov: 44,
    railColor: 0x3ef5b9,
    evaluate(t, anchors) {
      const floor = anchors.DANCE_FLOOR.pos;
      const sweep = Math.sin(t * Math.PI * 2) * 1.38;
      const r = 0.45 + Math.cos(t * Math.PI * 2) * 0.03;

      const nx = THREE.MathUtils.clamp(floor[0] + Math.sin(sweep) * r, -0.80, 0.80);
      const nz = THREE.MathUtils.clamp(floor[2] + Math.cos(sweep) * r, -0.45, 0.82);
      const ny = 0.22 + Math.sin(t * Math.PI * 2) * 0.024;

      return {
        pos: [nx, ny, nz],
        lookAt: [floor[0], anchors.DANCE_FLOOR.heroY + 0.015, floor[2]],
        roll: Math.sin(t * Math.PI * 2) * 0.02,
      };
    },
  },
  {
    id: 'OVERHEAD_DROP',
    label: 'Overhead Drop',
    shortLabel: 'DROP',
    laneTag: 'ATRIUM CRANE DROP',
    baseFov: 52,
    railColor: 0xff6b35,
    evaluate(t, anchors) {
      const floor = anchors.DANCE_FLOOR.pos;
      const booth = anchors.DJ_BOOTH.pos;

      const drop = t < 0.65
        ? smootherstep(t / 0.65)
        : 1.0 - smootherstep((t - 0.65) / 0.35);

      const spin = t * Math.PI * 2;
      const r = THREE.MathUtils.lerp(0.14, 0.46, drop);
      const nx = THREE.MathUtils.clamp(floor[0] + Math.sin(spin) * r, -0.56, 0.56);
      const nz = THREE.MathUtils.clamp(floor[2] + Math.cos(spin) * r + 0.08, -0.50, 0.56);
      const ny = THREE.MathUtils.lerp(0.81, 0.25, drop);

      const lookX = floor[0];
      const lookY = THREE.MathUtils.lerp(0.05, 0.16, drop);
      const lookZ = THREE.MathUtils.lerp(floor[2], THREE.MathUtils.lerp(floor[2], booth[2], 0.45), drop);

      return {
        pos: [nx, ny, nz],
        lookAt: [lookX, lookY, lookZ],
        roll: 0,
      };
    },
  },
];

// Beat-centric musical phrase loop durations (in bars)
export const LOOP_BAR_STEPS = Object.freeze([8, 16, 32, 4]);
export const AIM_MODES = Object.freeze(['AUTO', 'RAVER', 'BOOTH']);
export const LANE_MODES = Object.freeze(['AUTO', 'LOW', 'HIGH']);
export const ZOOM_MODES = Object.freeze(['MED', 'TIGHT', 'WIDE']);

export function createCameraRig(camera) {
  const state = {
    presetIndex: 3,       // Start on CROWD_GLIDE so the JNCO Raver Kid pops immediately!
    loopIndex: 0,         // Default 8B -> cycles 8B, 16B, 32B, 4B
    loopBars: LOOP_BAR_STEPS[0],
    aimMode: 'AUTO',      // 'AUTO' | 'RAVER' | 'BOOTH'
    laneMode: 'AUTO',     // 'AUTO' | 'LOW' | 'HIGH'
    zoomMode: 'MED',      // 'MED' | 'TIGHT' | 'WIDE'
    autoCycle: false,
    cutMode: false,       // false = silky S-curve glide between shots, true = instant DJ cut
    fovKickEnabled: true,
  };

  const currentPos = new THREE.Vector3();
  const currentLook = new THREE.Vector3();
  const targetPos = new THREE.Vector3();
  const targetLook = new THREE.Vector3();
  let currentRoll = 0;
  let initialized = false;
  let currentNormalizedPos = new THREE.Vector3();

  // Dedicated S-curve transition state for ultra-smooth glides when switching shot/aim/lane/zoom
  const glide = {
    active: false,
    elapsed: 0,
    duration: 2.5,
    fromPos: new THREE.Vector3(),
    fromLook: new THREE.Vector3(),
    fromRoll: 0,
    fromFov: 48,
  };

  // Continuous normalized phrase progress [0..1) so changing Loop Bars mid-flight NEVER jumps!
  let phraseProgress = 0;
  let prevClockBeats = null;
  let lastAutoLoopCount = 0;

  function getActivePreset() {
    return CAMERA_PRESETS[state.presetIndex];
  }

  function startGlideFromCurrent(durationOverride = null) {
    if (!initialized) return;
    glide.active = true;
    glide.elapsed = 0;
    // Scale glide smoothly with loop length (faster for 4B, dreamier for 16B/32B)
    const loopSlowness = Math.min(1.6, state.loopBars / 8);
    glide.duration = durationOverride ?? (2.1 + loopSlowness * 0.7);
    glide.fromPos.copy(currentPos);
    glide.fromLook.copy(currentLook);
    glide.fromRoll = currentRoll;
    glide.fromFov = camera.fov;
  }

  function setPresetByIndex(idx, instant = state.cutMode) {
    const next = ((idx % CAMERA_PRESETS.length) + CAMERA_PRESETS.length) % CAMERA_PRESETS.length;
    const changed = next !== state.presetIndex;
    state.presetIndex = next;
    if (instant) {
      glide.active = false;
      initialized = false;
    } else if (changed && initialized) {
      startGlideFromCurrent();
    }
    return getActivePreset();
  }

  function setPresetById(id, instant = state.cutMode) {
    const idx = CAMERA_PRESETS.findIndex((p) => p.id === id);
    if (idx >= 0) return setPresetByIndex(idx, instant);
    return getActivePreset();
  }

  function cycleNext(instant = state.cutMode) {
    return setPresetByIndex(state.presetIndex + 1, instant);
  }

  function cycleLoopBars() {
    state.loopIndex = (state.loopIndex + 1) % LOOP_BAR_STEPS.length;
    state.loopBars = LOOP_BAR_STEPS[state.loopIndex];
    return state.loopBars;
  }

  function setLoopBars(bars) {
    const idx = LOOP_BAR_STEPS.indexOf(bars);
    if (idx >= 0) {
      state.loopIndex = idx;
      state.loopBars = LOOP_BAR_STEPS[idx];
    } else if (typeof bars === 'number' && bars >= 2 && bars <= 64) {
      state.loopBars = bars;
    }
    return state.loopBars;
  }

  function cycleAimMode() {
    const idx = AIM_MODES.indexOf(state.aimMode);
    state.aimMode = AIM_MODES[(idx + 1) % AIM_MODES.length];
    startGlideFromCurrent(1.4);
    return state.aimMode;
  }

  function setAimMode(mode) {
    if (AIM_MODES.includes(mode) && mode !== state.aimMode) {
      state.aimMode = mode;
      startGlideFromCurrent(1.4);
    }
    return state.aimMode;
  }

  function cycleLaneMode() {
    const idx = LANE_MODES.indexOf(state.laneMode);
    state.laneMode = LANE_MODES[(idx + 1) % LANE_MODES.length];
    startGlideFromCurrent(2.0);
    return state.laneMode;
  }

  function setLaneMode(mode) {
    if (LANE_MODES.includes(mode) && mode !== state.laneMode) {
      state.laneMode = mode;
      startGlideFromCurrent(2.0);
    }
    return state.laneMode;
  }

  function cycleZoomMode() {
    const idx = ZOOM_MODES.indexOf(state.zoomMode);
    state.zoomMode = ZOOM_MODES[(idx + 1) % ZOOM_MODES.length];
    startGlideFromCurrent(1.5);
    return state.zoomMode;
  }

  function setZoomMode(mode) {
    if (ZOOM_MODES.includes(mode) && mode !== state.zoomMode) {
      state.zoomMode = mode;
      startGlideFromCurrent(1.5);
    }
    return state.zoomMode;
  }

  function resetPhase() {
    phraseProgress = 0;
    prevClockBeats = 0;
    lastAutoLoopCount = 0;
  }

  /**
   * Apply Director Focus (AIM), Elevation Trim (LANE), and Distance Trim (ZOOM)
   * on top of any preset's normalized sample while strictly preserving
   * the ±0.85 X/Z and [0.20..0.83] Y safe clearance envelope!
   */
  function applyDirectorTrims(rawSample, anchors) {
    let [nx, ny, nz] = rawSample.pos;
    let [lx, ly, lz] = rawSample.lookAt;

    // 1. Director Focus (AIM)
    if (state.aimMode === 'RAVER') {
      const floor = anchors.DANCE_FLOOR.pos;
      lx = floor[0];
      ly = anchors.DANCE_FLOOR.heroY + 0.015;
      lz = floor[2];
    } else if (state.aimMode === 'BOOTH') {
      const booth = anchors.DJ_BOOTH.pos;
      lx = booth[0];
      ly = anchors.DJ_BOOTH.lookY;
      lz = booth[2];
    }

    // 2. Elevation Trim (LANE: LOW y≈0.24 / HIGH y≈0.78)
    if (state.laneMode === 'LOW') {
      // Gentle subtle breathing around Low Lane center y = 0.24
      ny = 0.24 + (ny - 0.5) * 0.06;
    } else if (state.laneMode === 'HIGH') {
      // Gentle subtle breathing around High Lane center y = 0.78
      ny = 0.78 + (ny - 0.5) * 0.06;
    }

    // 3. Distance / Framing Trim (ZOOM: TIGHT / MED / WIDE)
    let fovOffset = 0;
    if (state.zoomMode === 'TIGHT') {
      // Pull 22% closer horizontally toward the focus point + tighter telephoto lens
      nx = THREE.MathUtils.lerp(nx, lx, 0.22);
      nz = THREE.MathUtils.lerp(nz, lz, 0.22);
      // Ensure we never get uncomfortably inside the raver/booth
      const dx = nx - lx;
      const dz = nz - lz;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.24 && dist > 0.001) {
        nx = lx + (dx / dist) * 0.24;
        nz = lz + (dz / dist) * 0.24;
      }
      fovOffset = -10;
    } else if (state.zoomMode === 'WIDE') {
      // Pull 20% farther out horizontally + wide cinema lens, clamped inside ±0.83 safe boundary!
      nx = lx + (nx - lx) * 1.22;
      nz = lz + (nz - lz) * 1.22;
      fovOffset = 14;
    }

    // Final airspace safety clamp (strictly inside ±0.84 X/Z, [0.20..0.83] Y)
    nx = THREE.MathUtils.clamp(nx, -0.84, 0.84);
    nz = THREE.MathUtils.clamp(nz, -0.84, 0.84);
    ny = THREE.MathUtils.clamp(ny, 0.20, 0.83);

    return {
      pos: [nx, ny, nz],
      lookAt: [lx, ly, lz],
      roll: rawSample.roll || 0,
      fovOffset,
    };
  }

  function update(clockState, anchors, dt) {
    if (prevClockBeats === null) {
      phraseProgress = (clockState.totalBeats / (state.loopBars * 4)) % 1.0;
    } else {
      const deltaBeats = clockState.totalBeats - prevClockBeats;
      if (deltaBeats >= 0 && deltaBeats < 4) {
        phraseProgress = (phraseProgress + deltaBeats / (state.loopBars * 4)) % 1.0;
      }
    }
    prevClockBeats = clockState.totalBeats;

    // Auto-cycle synced cleanly to the chosen Loop Bars duration!
    const currentLoopCount = Math.floor(clockState.totalBars / state.loopBars);
    if (state.autoCycle && currentLoopCount > lastAutoLoopCount) {
      setPresetByIndex(state.presetIndex + 1, state.cutMode);
    }
    lastAutoLoopCount = currentLoopCount;

    const preset = getActivePreset();
    const rawSample = preset.evaluate(phraseProgress, anchors);
    const sample = applyDirectorTrims(rawSample, anchors);

    currentNormalizedPos.set(sample.pos[0], sample.pos[1], sample.pos[2]);
    toWorld(sample.pos[0], sample.pos[1], sample.pos[2], targetPos);
    toWorld(sample.lookAt[0], sample.lookAt[1], sample.lookAt[2], targetLook);

    // Subtle cinema breathing on kick (softer on slower loops like 16B / 32B)
    const energyScale = THREE.MathUtils.clamp(8 / state.loopBars, 0.3, 1.25);
    const beatBump = clockState.beatPulse * 0.020 * energyScale;
    targetPos.y += beatBump;

    const desiredRoll = sample.roll;
    const kickFov = state.fovKickEnabled
      ? (clockState.downbeatPulse * 1.0 + clockState.beatPulse * 0.3) * energyScale
      : 0;
    const desiredFov = THREE.MathUtils.clamp(preset.baseFov + sample.fovOffset + kickFov, 28, 74);

    const safeDt = Math.min(dt, 0.1);

    if (!initialized) {
      currentPos.copy(targetPos);
      currentLook.copy(targetLook);
      currentRoll = desiredRoll;
      camera.fov = desiredFov;
      camera.updateProjectionMatrix();
      initialized = true;
    } else if (glide.active) {
      // Silky quintic S-curve glide between shots / aim / lane / zoom changes
      glide.elapsed += safeDt;
      const rawT = Math.min(1, glide.elapsed / glide.duration);
      const ease = smootherstep(rawT);

      currentPos.lerpVectors(glide.fromPos, targetPos, ease);
      currentLook.lerpVectors(glide.fromLook, targetLook, ease);
      currentRoll = THREE.MathUtils.lerp(glide.fromRoll, desiredRoll, ease);
      const nextFov = THREE.MathUtils.lerp(glide.fromFov, desiredFov, ease);
      if (Math.abs(camera.fov - nextFov) > 0.01) {
        camera.fov = nextFov;
        camera.updateProjectionMatrix();
      }

      if (rawT >= 1) {
        glide.active = false;
      }
    } else {
      // Gentle liquid follow damping along the active rail
      const damp = 1.0 - Math.exp(-3.2 * safeDt);
      currentPos.lerp(targetPos, damp);
      currentLook.lerp(targetLook, damp);
      currentRoll = THREE.MathUtils.lerp(currentRoll, desiredRoll, damp);

      if (Math.abs(camera.fov - desiredFov) > 0.02) {
        camera.fov = THREE.MathUtils.lerp(camera.fov, desiredFov, 1.0 - Math.exp(-5.5 * safeDt));
        camera.updateProjectionMatrix();
      }
    }

    camera.position.copy(currentPos);
    camera.lookAt(currentLook);
    if (Math.abs(currentRoll) > 0.0001) {
      camera.rotateZ(currentRoll);
    }

    return {
      preset,
      normalizedPos: currentNormalizedPos,
      worldPos: currentPos,
      worldLook: currentLook,
      phraseT: phraseProgress,
      loopBars: state.loopBars,
      aimMode: state.aimMode,
      laneMode: state.laneMode,
      zoomMode: state.zoomMode,
    };
  }

  /**
   * Generate world-space spline points for a preset reflecting live LANE & ZOOM trims
   * so X-Ray debug rails move up/down and in/out in real time!
   */
  function samplePresetRail(preset, anchors, segments = 64) {
    const pts = [];
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const raw = preset.evaluate(t, anchors);
      const trimmed = applyDirectorTrims(raw, anchors);
      pts.push(toWorld(trimmed.pos[0], trimmed.pos[1], trimmed.pos[2]));
    }
    return pts;
  }

  return {
    state,
    presets: CAMERA_PRESETS,
    loopBarSteps: LOOP_BAR_STEPS,
    aimModes: AIM_MODES,
    laneModes: LANE_MODES,
    zoomModes: ZOOM_MODES,
    getActivePreset,
    setPresetByIndex,
    setPresetById,
    cycleNext,
    cycleLoopBars,
    setLoopBars,
    cycleAimMode,
    setAimMode,
    cycleLaneMode,
    setLaneMode,
    cycleZoomMode,
    setZoomMode,
    resetPhase,
    update,
    samplePresetRail,
  };
}
