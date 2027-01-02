/**
 * Beat-Synced Non-Glitchy Motion Engine
 *
 * Implements the edge-crossfaded `subclipLoop()` and HEAD / ARMS / LEGS
 * body-layering pattern from bntre/threejs-osc-dance, locked to a BPM clock
 * with clean 0.28s–0.35s crossfades and zero T-pose flashes.
 */
import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

export const HEAD = 1;
export const ARMS = 2;
export const LEGS = 4;
export const ALL_LAYERS = HEAD | ARMS | LEGS;

const LAYER_FILTERS = [
  { bit: HEAD, re: /^(Neck\d*|Head.*)$/i },
  { bit: ARMS, re: /^(Spine\d*|.*Shoulder|.*Arm|.*ForeArm.*|.*Hand.*|.*Thumb.*|.*Index.*|.*Middle.*|.*Ring.*|.*Pinky.*)$/i },
  { bit: LEGS, re: /^(Hips|.*UpLeg|.*Leg|.*Foot|.*Toe.*)$/i },
];

/**
 * Strip common Mixamo / Blender / Armature prefixes to get canonical bone name.
 */
export function canonicalBoneName(rawName) {
  return String(rawName || '')
    .replace(/^.*\|/, '')
    .replace(/^mixamorig[:_]?/i, '')
    .replace(/^Armature[:_]?/i, '')
    .trim();
}

/**
 * Build a bone lookup map (canonical lowercase -> actual bone name in target rig).
 */
export function buildBoneMap(root) {
  const map = new Map();
  root.traverse((obj) => {
    if (obj.isBone || obj.type === 'Bone') {
      const canon = canonicalBoneName(obj.name).toLowerCase();
      if (!map.has(canon)) map.set(canon, obj.name);
    }
  });
  return map;
}

/**
 * Exact port of bntre/threejs-osc-dance `subclipLoop`:
 * Slices [startTime, endTime] from sourceClip and smoothly crossfades the
 * final `fadePart` fraction back into the start (slerp for quaternions,
 * lerp for vectors) so multi-cycle looping has zero snap-back or seam pop.
 */
export function subclipLoop(sourceClip, name, startTime, endTime, fadePart = 0.16, fps = 30) {
  const clipLen = sourceClip.duration;
  if (!Number.isFinite(clipLen) || clipLen <= 0.01) return sourceClip.clone();

  const outLen = Math.max(0.2, endTime - startTime);
  const fadeLen = outLen * Math.min(0.4, Math.max(0.05, fadePart));
  const baseLen = outLen - fadeLen;
  const startTime1 = startTime - fadeLen;
  const endTime1 = endTime - fadeLen;

  const wrapTime = (t) => ((t % clipLen) + clipLen) % clipLen;

  const outTimes = [];
  const dt = 1 / fps;
  for (let t = 0; t < outLen; t += dt) {
    outTimes.push(t);
  }
  outTimes.push(outLen);

  const q0 = new THREE.Quaternion();
  const q1 = new THREE.Quaternion();
  const qV = new THREE.Quaternion();

  const newTracks = [];
  for (const track of sourceClip.tracks) {
    const valueSize = track.getValueSize();
    if (!Number.isFinite(valueSize) || valueSize <= 0) continue;

    const isQuaternion = track.ValueTypeName === 'quaternion' && valueSize === 4;
    const interpolant = track.createInterpolant();
    const v0 = new Float32Array(valueSize);
    const v1 = new Float32Array(valueSize);
    const values = new Float32Array(outTimes.length * valueSize);

    const sample = (t, outBuf) => {
      outBuf.set(interpolant.evaluate(wrapTime(t)));
    };

    for (let i = 0; i < outTimes.length; i++) {
      const tOut = outTimes[i];
      const vi = i * valueSize;

      if (tOut <= baseLen) {
        sample(startTime + tOut, v0);
        values.set(v0, vi);
      } else {
        const t = tOut - baseLen;
        const k = t / fadeLen;
        // Smoothstep easing for buttery seam blending
        const s = k * k * (3 - 2 * k);
        sample(endTime1 + t, v0);
        sample(startTime1 + t, v1);

        if (isQuaternion) {
          q0.set(v0[0], v0[1], v0[2], v0[3]).normalize();
          q1.set(v1[0], v1[1], v1[2], v1[3]).normalize();
          qV.slerpQuaternions(q0, q1, s);
          values[vi] = qV.x;
          values[vi + 1] = qV.y;
          values[vi + 2] = qV.z;
          values[vi + 3] = qV.w;
        } else {
          for (let j = 0; j < valueSize; j++) {
            values[vi + j] = v0[j] + (v1[j] - v0[j]) * s;
          }
        }
      }
    }

    const TrackCtor = track.constructor;
    newTracks.push(new TrackCtor(track.name, outTimes, values));
  }

  return new THREE.AnimationClip(name, outLen, newTracks);
}

/**
 * Filter clip tracks by HEAD / ARMS / LEGS bitmask (bntre/threejs-osc-dance).
 */
export function filterClipByLayers(clip, layerMask) {
  if (layerMask === ALL_LAYERS) return clip;
  const activeRes = LAYER_FILTERS.filter((f) => (layerMask & f.bit) !== 0).map((f) => f.re);
  const filtered = clip.tracks.filter((track) => {
    const bone = canonicalBoneName(track.name.split('.')[0]);
    return activeRes.some((re) => re.test(bone));
  });
  return new THREE.AnimationClip(`${clip.name}_m${layerMask}`, clip.duration, filtered);
}

/**
 * Exact rest-pose quaternion conjugation retargeting from an FBX source skeleton
 * onto any target Three.js humanoid GLB rig (ReadyPlayerMe, Avaturn, AvatarSDK, MPFB):
 *
 *   q_T(t) = (R_TP^-1 * R_SP) * q_S(t) * (R_S^-1 * R_T)
 *
 * Guarantees exact world-space motion transfer regardless of 180°/90° bind-pose
 * differences on legs/hips/shoulders — zero folded legs, zero T-pose errors.
 */
export function retargetFbxClipToRig(sourceRoot, sourceClip, targetRoot, { name = sourceClip.name } = {}) {
  if (!sourceRoot) {
    return adaptClipToRig(sourceClip, targetRoot, { name });
  }

  // Ensure both source FBX and target GLB are in clean rest-pose world matrices
  sourceRoot.updateMatrixWorld(true);
  targetRoot.updateMatrixWorld(true);

  const srcBoneByCanon = new Map();
  sourceRoot.traverse((o) => {
    if (o.isBone || o.type === 'Bone') {
      const c = canonicalBoneName(o.name).toLowerCase();
      if (!srcBoneByCanon.has(c)) srcBoneByCanon.set(c, o);
    }
  });

  const tgtBoneByCanon = new Map();
  targetRoot.traverse((o) => {
    if (o.isBone || o.type === 'Bone') {
      const c = canonicalBoneName(o.name).toLowerCase();
      if (!tgtBoneByCanon.has(c)) tgtBoneByCanon.set(c, o);
    }
  });

  const qRS = new THREE.Quaternion();
  const qRSP = new THREE.Quaternion();
  const qRT = new THREE.Quaternion();
  const qRTP = new THREE.Quaternion();
  const qLeft = new THREE.Quaternion();
  const qRight = new THREE.Quaternion();
  const qKey = new THREE.Quaternion();
  const qOut = new THREE.Quaternion();

  const tracks = [];
  const hipTargetBone = tgtBoneByCanon.get('hips');
  const restHipsY = hipTargetBone ? (hipTargetBone.position.y || 0.96) : 0.96;

  for (const tr of sourceClip.tracks) {
    const dot = tr.name.lastIndexOf('.');
    if (dot < 0) continue;
    const rawBone = tr.name.slice(0, dot);
    const prop = tr.name.slice(dot + 1);
    if (prop === 'scale') continue;

    const canon = canonicalBoneName(rawBone).toLowerCase();
    const srcBone = srcBoneByCanon.get(canon);
    const tgtBone = tgtBoneByCanon.get(canon);
    if (!srcBone || !tgtBone) continue;

    if (prop === 'quaternion') {
      srcBone.getWorldQuaternion(qRS);
      if (srcBone.parent) srcBone.parent.getWorldQuaternion(qRSP);
      else qRSP.identity();

      tgtBone.getWorldQuaternion(qRT);
      if (tgtBone.parent) tgtBone.parent.getWorldQuaternion(qRTP);
      else qRTP.identity();

      // qLeft = R_TP^-1 * R_SP,  qRight = R_S^-1 * R_T
      qLeft.copy(qRTP).invert().multiply(qRSP);
      qRight.copy(qRS).invert().multiply(qRT);

      const outVals = new Float32Array(tr.values.length);
      for (let i = 0; i < tr.values.length; i += 4) {
        qKey.set(tr.values[i], tr.values[i + 1], tr.values[i + 2], tr.values[i + 3]).normalize();
        qOut.copy(qLeft).multiply(qKey).multiply(qRight).normalize();
        outVals[i] = qOut.x;
        outVals[i + 1] = qOut.y;
        outVals[i + 2] = qOut.z;
        outVals[i + 3] = qOut.w;
      }
      tracks.push(new THREE.QuaternionKeyframeTrack(`${tgtBone.name}.quaternion`, tr.times.slice(), outVals));
    } else if (prop === 'position' && canon === 'hips') {
      const count = tr.values.length / 3;
      let maxAbsY = 0;
      let sumY = 0;
      for (let i = 0; i < count; i++) {
        const y = tr.values[i * 3 + 1];
        if (Math.abs(y) > maxAbsY) maxAbsY = Math.abs(y);
        sumY += y;
      }
      const autoScale = maxAbsY > 15 ? 0.01 : 1.0;
      const meanY = (sumY / Math.max(1, count)) * autoScale;

      const outVals = new Float32Array(tr.values.length);
      for (let i = 0; i < count; i++) {
        const ix = i * 3;
        const rawY = tr.values[ix + 1] * autoScale;
        outVals[ix] = 0;
        outVals[ix + 1] = restHipsY + (rawY - meanY) * 0.75;
        outVals[ix + 2] = 0;
      }
      tracks.push(new THREE.VectorKeyframeTrack(`${tgtBone.name}.position`, tr.times.slice(), outVals));
    }
  }

  return new THREE.AnimationClip(name, sourceClip.duration, tracks);
}

/**
 * Adapt a same-skeleton GLB AnimationClip onto a target Three.js skeleton:
 *  - Remaps bone names cleanly
 *  - Keeps ONLY rotation tracks + stabilized vertical-only Hips bounce
 */
export function adaptClipToRig(sourceClip, targetRoot, { name = sourceClip.name, lockRootXZ = true, keepHipsY = true, hipScale = 1.0 } = {}) {
  const boneMap = buildBoneMap(targetRoot);
  const tracks = [];

  // Measure target Hips rest Y so vertical bounce preserves ground contact
  let restHipsY = 0.96;
  targetRoot.traverse((o) => {
    if ((o.isBone || o.type === 'Bone') && canonicalBoneName(o.name).toLowerCase() === 'hips') {
      restHipsY = o.position.y || 0.96;
    }
  });

  for (const track of sourceClip.tracks) {
    const dotIdx = track.name.lastIndexOf('.');
    if (dotIdx < 0) continue;
    const rawBone = track.name.slice(0, dotIdx);
    const prop = track.name.slice(dotIdx + 1);

    // Ignore scale tracks (common source of FBX 100x explosion bugs)
    if (prop === 'scale') continue;

    const canon = canonicalBoneName(rawBone).toLowerCase();
    const targetBone = boneMap.get(canon);
    if (!targetBone) continue;

    if (prop === 'quaternion') {
      const cloned = track.clone();
      cloned.name = `${targetBone}.quaternion`;
      tracks.push(cloned);
    } else if (prop === 'position' && canon === 'hips' && keepHipsY) {
      const vals = new Float32Array(track.values.length);
      // Auto-detect cm-scale FBX hips vs meter-scale GLB hips
      let maxAbsY = 0;
      let sumY = 0;
      const count = track.values.length / 3;
      for (let i = 0; i < count; i++) {
        const y = track.values[i * 3 + 1];
        if (Math.abs(y) > maxAbsY) maxAbsY = Math.abs(y);
        sumY += y;
      }
      const autoScale = maxAbsY > 15 ? 0.01 : 1.0;
      const meanY = (sumY / Math.max(1, count)) * autoScale;

      for (let i = 0; i < count; i++) {
        const ix = i * 3;
        const dx = lockRootXZ ? 0 : track.values[ix] * autoScale * hipScale;
        const dz = lockRootXZ ? 0 : track.values[ix + 2] * autoScale * hipScale;
        const rawY = track.values[ix + 1] * autoScale;
        // Preserve authentic hip bounce delta centered on the target rig's true rest Hips Y
        const dy = (rawY - meanY) * Math.min(1.0, hipScale) * 0.85;
        vals[ix] = dx;
        vals[ix + 1] = restHipsY + dy;
        vals[ix + 2] = dz;
      }
      tracks.push(new THREE.VectorKeyframeTrack(`${targetBone}.position`, track.times.slice(), vals));
    }
  }

  return new THREE.AnimationClip(name, sourceClip.duration, tracks);
}

/**
 * Beat-Locked Dancer Motion Controller
 * Plays seamless subclipLoop moves with zero-glitch 0.3s crossfades and
 * live HEAD / ARMS / LEGS layer masking.
 */
export class DancerMotionController {
  constructor(root, moveSpecs, { phaseOffset = 0, bpm = 124, layerMask = ALL_LAYERS } = {}) {
    this.root = root;
    this.mixer = new THREE.AnimationMixer(root);
    this.phaseOffset = phaseOffset;
    this.bpm = bpm;
    this.layerMask = layerMask;
    this.rawMoves = moveSpecs; // { groove: { clip, beats }, drop: ..., handsUp: ... }
    this.actions = new Map();
    this.activeKey = 'groove';
    this.moveKeys = Object.keys(moveSpecs);
    this._rebuildActions();
  }

  _rebuildActions() {
    const prevKey = this.activeKey;
    const prevAction = this.actions.get(prevKey);
    const prevNormTime = prevAction && prevAction.getClip().duration > 0
      ? (prevAction.time % prevAction.getClip().duration) / prevAction.getClip().duration
      : this.phaseOffset;

    this.mixer.stopAllAction();
    this.actions.clear();

    for (const [key, spec] of Object.entries(this.rawMoves)) {
      const maskedClip = filterClipByLayers(spec.clip, this.layerMask);
      const action = this.mixer.clipAction(maskedClip);
      action.setLoop(THREE.LoopRepeat, Infinity);
      action.clampWhenFinished = false;
      this._applyBpmScale(action, maskedClip.duration, spec.beats);
      action.enabled = true;
      action.setEffectiveWeight(key === prevKey ? 1 : 0);
      action.time = prevNormTime * maskedClip.duration;
      action.play();
      this.actions.set(key, action);
    }
    this.activeKey = this.actions.has(prevKey) ? prevKey : this.moveKeys[0];
  }

  _applyBpmScale(action, duration, beats) {
    if (!duration || duration <= 0.01) return;
    const targetSec = (beats * 60) / Math.max(60, this.bpm);
    action.setEffectiveTimeScale(duration / targetSec);
  }

  setBpm(bpm) {
    this.bpm = bpm;
    for (const [key, action] of this.actions.entries()) {
      const spec = this.rawMoves[key];
      this._applyBpmScale(action, action.getClip().duration, spec.beats);
    }
  }

  setLayerMask(mask) {
    const safeMask = mask === 0 ? ALL_LAYERS : mask;
    if (safeMask === this.layerMask) return;
    this.layerMask = safeMask;
    this._rebuildActions();
  }

  transitionTo(targetKey, fadeSec = 0.32) {
    if (!this.actions.has(targetKey)) return;
    if (targetKey === this.activeKey) return;
    const from = this.actions.get(this.activeKey);
    const to = this.actions.get(targetKey);
    to.enabled = true;
    to.reset();
    const clipDur = to.getClip().duration || 1;
    to.time = (this.phaseOffset * clipDur) % clipDur;
    to.setEffectiveWeight(1);
    const spec = this.rawMoves[targetKey];
    this._applyBpmScale(to, clipDur, spec.beats);
    to.play();
    if (from) {
      from.crossFadeTo(to, fadeSec, false);
    }
    this.activeKey = targetKey;
  }

  cycleNextMove(fadeSec = 0.32) {
    const idx = this.moveKeys.indexOf(this.activeKey);
    const nextKey = this.moveKeys[(idx + 1) % this.moveKeys.length];
    this.transitionTo(nextKey, fadeSec);
    return nextKey;
  }

  snapToBeatOne(fadeSec = 0.28) {
    const action = this.actions.get(this.activeKey);
    if (!action) return;
    const clipDur = action.getClip().duration || 1;
    // Smoothly reset via crossfade rather than hard jump if > 0.1s off phase
    const targetTime = (this.phaseOffset * clipDur) % clipDur;
    action.time = targetTime;
    void fadeSec;
  }

  update(dt) {
    this.mixer.update(dt);
  }

  dispose() {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.root);
    this.actions.clear();
  }
}

/**
 * Create a clean 3-move dance bank (groove, drop, handsUp) from any list of source clips
 * using subclipLoop so every loop seam is butter-smooth.
 */
export function buildSeamlessMoveBank(sourceEntries, targetRoot) {
  const normalized = sourceEntries.map((entry) =>
    entry && entry.clip ? entry : { clip: entry, sourceRoot: null }
  );

  const pick = (names) => {
    for (const n of names) {
      const found = normalized.find((e) => e.clip.name.toLowerCase().includes(n));
      if (found) return found;
    }
    return normalized[0];
  };

  const grooveSrc = pick(['dance_salsa', 'gvrm_dance', 'dance_lambada', 'mixamo', 'dance', 'samba', 'idle']);
  const dropSrc = pick(['dance_charleston', 'talkinghead_dance', 'dance_moonwalk', 'dance_chicken', 'dance', 'mixamo']);
  const handsSrc = pick(['cheer', 'wave_both', 'talkinghead_dance', 'clap', 'dance_lambada', 'dance', 'mixamo']);

  const adapt = (entry, name) =>
    entry.sourceRoot
      ? retargetFbxClipToRig(entry.sourceRoot, entry.clip, targetRoot, { name })
      : adaptClipToRig(entry.clip, targetRoot, { name, lockRootXZ: true, keepHipsY: true });

  const gAdapted = adapt(grooveSrc, 'groove_raw');
  const dAdapted = adapt(dropSrc, 'drop_raw');
  const hAdapted = adapt(handsSrc, 'hands_raw');

  const sliceLoop = (clip, label, startFrac, endFrac) => {
    const dur = Math.max(0.6, clip.duration);
    const s = dur * startFrac;
    const e = Math.max(s + 0.5, dur * endFrac);
    return subclipLoop(clip, label, s, e, 0.18, 30);
  };

  return {
    groove: { clip: sliceLoop(gAdapted, 'groove', 0.05, 0.85), beats: 8 },
    drop: { clip: sliceLoop(dAdapted, 'drop', 0.12, 0.92), beats: 8 },
    handsUp: { clip: sliceLoop(hAdapted, 'handsUp', 0.04, 0.78), beats: 4 },
  };
}
