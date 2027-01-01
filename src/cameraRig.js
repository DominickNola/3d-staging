import * as THREE from 'three';
import { toWorld } from './stageSpace.js?v=2';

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
 * Tuned for lush, cinema-crane motion so the dancers and lights carry the
 * high-energy beat while the camera glides effortlessly inside the safe lanes:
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
    bars: 8,
    baseFov: 48,
    railColor: 0x00f0ff,
    evaluate(t, anchors) {
      // 8-bar slow cinema push from dance floor toward DJ_BOOTH, then smooth pullback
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
    bars: 16,
    baseFov: 52,
    railColor: 0xff3ee0,
    evaluate(t, anchors) {
      // Lush 16-bar 360-degree high-lane orbit inside ±0.85 X/Z
      const angle = t * Math.PI * 2 + Math.PI * 0.25;
      const radius = 0.77;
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
    bars: 8,
    baseFov: 54,
    railColor: 0xffe14d,
    evaluate(t, anchors) {
      // 8-bar majestic floating drone swoop through the clear central atrium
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
    bars: 8,
    baseFov: 44,
    railColor: 0x3ef5b9,
    evaluate(t, anchors) {
      // 8-bar slow steadicam hero arc around the JNCO raver kid on DANCE_FLOOR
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
    bars: 8,
    baseFov: 52,
    railColor: 0xff6b35,
    evaluate(t, anchors) {
      // 8-bar slow hypnotic crane drop down the central atrium chute & gentle rise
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

export const CAMERA_SPEED_STEPS = Object.freeze([1.0, 0.75, 0.5, 0.25]);

export function createCameraRig(camera) {
  const state = {
    presetIndex: 3,       // Start on CROWD_GLIDE so the JNCO Raver Kid pops immediately!
    speedIndex: 0,        // Index into CAMERA_SPEED_STEPS (100%, 75%, 50%, 25%)
    speedScale: 1.0,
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

  // Dedicated S-curve transition state for ultra-smooth shot-to-shot glides
  const glide = {
    active: false,
    elapsed: 0,
    duration: 2.5,
    fromPos: new THREE.Vector3(),
    fromLook: new THREE.Vector3(),
    fromRoll: 0,
    fromFov: 48,
  };

  // Continuous camera beat accumulator so changing cam speed mid-flight never jumps!
  let camBeats = 0;
  let prevClockBeats = null;

  function getActivePreset() {
    return CAMERA_PRESETS[state.presetIndex];
  }

  function startGlideFromCurrent() {
    if (!initialized) return;
    glide.active = true;
    glide.elapsed = 0;
    // Slower, dreamier glide duration (2.4s at 100%, up to ~3.6s at 25% slow cam)
    glide.duration = 2.4 + (1.0 - state.speedScale) * 1.6;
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

  function cycleSpeed() {
    state.speedIndex = (state.speedIndex + 1) % CAMERA_SPEED_STEPS.length;
    state.speedScale = CAMERA_SPEED_STEPS[state.speedIndex];
    return state.speedScale;
  }

  function setSpeed(scale) {
    const idx = CAMERA_SPEED_STEPS.indexOf(scale);
    if (idx >= 0) {
      state.speedIndex = idx;
      state.speedScale = CAMERA_SPEED_STEPS[idx];
    } else if (typeof scale === 'number' && scale > 0 && scale <= 2) {
      state.speedScale = scale;
    }
    return state.speedScale;
  }

  function resetPhase() {
    camBeats = 0;
    prevClockBeats = 0;
  }

  function update(clockState, anchors, dt) {
    // Auto-cycle smoothly every 8 bars to match the relaxed cinema phrasing
    if (state.autoCycle && clockState.phrase8Changed && clockState.phrase8Index > 0) {
      setPresetByIndex(state.presetIndex + 1, state.cutMode);
    }

    if (prevClockBeats === null) {
      camBeats = clockState.totalBeats;
    } else {
      const deltaBeats = clockState.totalBeats - prevClockBeats;
      if (deltaBeats >= 0 && deltaBeats < 4) {
        camBeats += deltaBeats * state.speedScale;
      }
    }
    prevClockBeats = clockState.totalBeats;

    const preset = getActivePreset();
    const phraseLenBeats = preset.bars * 4;
    const phraseT = (((camBeats % phraseLenBeats) + phraseLenBeats) % phraseLenBeats) / phraseLenBeats;
    const sample = preset.evaluate(phraseT, anchors);

    currentNormalizedPos.set(sample.pos[0], sample.pos[1], sample.pos[2]);
    toWorld(sample.pos[0], sample.pos[1], sample.pos[2], targetPos);
    toWorld(sample.lookAt[0], sample.lookAt[1], sample.lookAt[2], targetLook);

    // Subtle cinema breathing on kick (gentle so camera never feels jittery)
    const bounceScale = 0.25 + 0.75 * state.speedScale;
    const beatBump = clockState.beatPulse * 0.022 * bounceScale;
    targetPos.y += beatBump;

    const desiredRoll = sample.roll || 0;
    const kickFov = state.fovKickEnabled
      ? (clockState.downbeatPulse * 1.1 + clockState.beatPulse * 0.35) * bounceScale
      : 0;
    const desiredFov = preset.baseFov + kickFov;

    const safeDt = Math.min(dt, 0.1);

    if (!initialized) {
      currentPos.copy(targetPos);
      currentLook.copy(targetLook);
      currentRoll = desiredRoll;
      camera.fov = desiredFov;
      camera.updateProjectionMatrix();
      initialized = true;
    } else if (glide.active) {
      // Silky quintic S-curve glide from previous shot into the new rail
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
        camera.fov = THREE.MathUtils.lerp(camera.fov, desiredFov, 1.0 - Math.exp(-6 * safeDt));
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
      phraseT,
      speedScale: state.speedScale,
    };
  }

  /**
   * Generate world-space spline points for a preset so the debug overlay
   * can visualize every camera rail in 3D.
   */
  function samplePresetRail(preset, anchors, segments = 64) {
    const pts = [];
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const sample = preset.evaluate(t, anchors);
      pts.push(toWorld(sample.pos[0], sample.pos[1], sample.pos[2]));
    }
    return pts;
  }

  return {
    state,
    presets: CAMERA_PRESETS,
    speedSteps: CAMERA_SPEED_STEPS,
    getActivePreset,
    setPresetByIndex,
    setPresetById,
    cycleNext,
    cycleSpeed,
    setSpeed,
    resetPhase,
    update,
    samplePresetRail,
  };
}
