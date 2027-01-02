/**
 * GPU-Instanced Skinned Crowd Engine
 *
 * Uses @three.ez/instanced-mesh (InstancedMesh2 + initSkeleton + updateBones)
 * on vovche/humans lightweight adult club silhouettes (human_man_crowd.glb &
 * human_woman_crowd.glb) — up to 50 independently phased dancers in 2 draw calls.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createInstancedMesh2From } from '@three.ez/instanced-mesh';
import { subclipLoop } from './motionEngine.js?v=5';

const MAX_CROWD = 50;

// Avant-garde dark club outfit tints (low saturation, rich obsidian/slate/plum/midnight)
const CLUB_TINTS = [
  0x2c303a,
  0x24262e,
  0x36313d,
  0x222c34,
  0x3a2e34,
  0x282b30,
  0x1f252e,
  0x323640,
];

function seededRand(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export class GPUCrowdEngine {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'GPUInstancedCrowd';
    this.scene.add(this.group);

    this.loaded = false;
    this.loadingPromise = null;
    this.batches = []; // { mesh: InstancedMesh2, mixer, action, clipDur, beats, maxCount, entries }
    this.targetCount = 0;
    this.bpm = 124;
    this.elapsed = 0;
    this.moveMode = 'groove'; // groove | drop | handsUp
    this.perInstanceTris = 1756;
  }

  async ensureLoaded() {
    if (this.loaded) return;
    if (this.loadingPromise) return this.loadingPromise;

    this.loadingPromise = (async () => {
      try {
        const loader = new GLTFLoader();
        const [manGltf, womanGltf] = await Promise.all([
          loader.loadAsync('./assets/human_man_crowd.glb'),
          loader.loadAsync('./assets/human_woman_crowd.glb'),
        ]);

        const slots = this._generateFloorSlots(MAX_CROWD);
        const half = Math.ceil(MAX_CROWD / 2);

        const batchA = this._buildBatch(manGltf, slots.slice(0, half), 'crowd_men');
        const batchB = this._buildBatch(womanGltf, slots.slice(half), 'crowd_women');
        this.batches = [batchA, batchB];
        this.loaded = true;
        this.setCount(this.targetCount);
      } catch (err) {
        this.loadingPromise = null;
        throw err;
      }
    })();

    return this.loadingPromise;
  }

  _generateFloorSlots(count) {
    const rand = seededRand(3052027);
    const slots = [];
    // Curved audience semi-circle flanking & wrapping behind the main dancers — 100% visible in STATIC & ORBIT!
    for (let i = 0; i < count; i++) {
      const ring = Math.floor(i / 14);
      const t = (i % 14) / 13; // 0..1 left-to-right arc
      // Wrap from left flank (-135°) through back-center to right flank (+135°), keeping center hero spot clear
      const side = i % 2 === 0 ? -1 : 1;
      const lane = Math.floor((i % 14) / 2); // 0..6 per side
      const x = side * (2.35 + lane * 0.72 + (rand() - 0.5) * 0.32);
      const z = -2.2 + ring * 1.45 + lane * 0.38 + (rand() - 0.5) * 0.42;
      const yaw = Math.atan2(-x, -5.0 - z) + (rand() - 0.5) * 0.28;
      const scale = 0.93 + rand() * 0.14;
      const phase = rand();
      const tint = CLUB_TINTS[Math.floor(rand() * CLUB_TINTS.length)];
      void t;
      slots.push({ x, z, yaw, scale, phase, tint });
    }
    return slots;
  }

  _buildBatch(gltf, slots, name) {
    let skinned = null;
    gltf.scene.traverse((obj) => {
      if (obj.isSkinnedMesh && !skinned) skinned = obj;
    });
    if (!skinned) {
      throw new Error(`No SkinnedMesh found in ${name}`);
    }

    // Track triangle count for telemetry
    const idxCount = skinned.geometry.index
      ? skinned.geometry.index.count
      : skinned.geometry.attributes.position.count;
    this.perInstanceTris = Math.round(idxCount / 3);

    // Dark avant-garde club silhouette material (replaces bright casual defaults cleanly)
    const baseMat = skinned.material.clone();
    baseMat.color.setHex(0xffffff); // multiplied by per-instance dark club color
    baseMat.roughness = 0.58;
    baseMat.metalness = 0.24;
    if (baseMat.map) {
      baseMat.color.setHex(0x9ea8b8);
    }
    skinned.material = baseMat;

    // Detach original SkinnedMesh from rigRoot per agargaro/instanced-mesh examples/skeleton.ts,
    // and keep rigRoot mounted in the scene graph so skeleton bone hierarchy stays valid!
    const rigRoot = gltf.scene;
    rigRoot.updateMatrixWorld(true);
    const parentNode = skinned.parent || rigRoot;
    skinned.removeFromParent();

    // Build seamless looping clips using subclipLoop
    const findClip = (names) => {
      for (const n of names) {
        const c = gltf.animations.find((a) => a.name.toLowerCase().includes(n));
        if (c) return c;
      }
      return gltf.animations[0];
    };

    const rawGroove = findClip(['dance_chicken', 'idle', 'wave']);
    const rawDrop = findClip(['jumping_jacks', 'wave_both', 'cheer']);
    const rawHands = findClip(['cheer', 'wave_both', 'clap']);

    const clips = {
      groove: { clip: subclipLoop(rawGroove, `${name}_groove`, rawGroove.duration * 0.08, rawGroove.duration * 0.85, 0.18, 24), beats: 8 },
      drop: { clip: subclipLoop(rawDrop, `${name}_drop`, 0, rawDrop.duration * 0.92, 0.18, 24), beats: 4 },
      handsUp: { clip: subclipLoop(rawHands, `${name}_hands`, 0, rawHands.duration * 0.88, 0.18, 24), beats: 4 },
    };

    const mixer = new THREE.AnimationMixer(rigRoot);
    const actions = {};
    for (const [k, spec] of Object.entries(clips)) {
      const act = mixer.clipAction(spec.clip);
      act.setLoop(THREE.LoopRepeat, Infinity);
      actions[k] = { action: act, duration: spec.clip.duration, beats: spec.beats };
    }
    actions.groove.action.play();

    // Ensure bounding volumes exist and disable per-object culling so all active crowd instances render
    skinned.geometry.computeBoundingBox();
    skinned.geometry.computeBoundingSphere();

    // Instantiate GPU-skinned InstancedMesh2
    const iMesh = createInstancedMesh2From(skinned, {
      capacity: slots.length,
      createEntities: true,
      perObjectFrustumCulled: false,
    });
    iMesh.name = name;
    iMesh.castShadow = false;
    iMesh.receiveShadow = true;
    iMesh.frustumCulled = false;
    iMesh.perObjectFrustumCulled = false;

    const upAxis = new THREE.Vector3(0, 1, 0);
    iMesh.addInstances(slots.length, (obj, idx) => {
      const s = slots[idx];
      obj.position.set(s.x, 0, s.z);
      obj.quaternion.setFromAxisAngle(upAxis, s.yaw);
      obj.scale.setScalar(s.scale);
      obj.color = s.tint;
      obj.visible = true;
      obj.updateMatrix();
    });

    parentNode.add(iMesh);
    this.group.add(rigRoot);
    rigRoot.updateMatrixWorld(true);

    return {
      iMesh,
      rigRoot,
      mixer,
      actions,
      activeKey: 'groove',
      slots,
      activeCount: 0,
    };
  }

  async setCount(count) {
    this.targetCount = Math.max(0, Math.min(MAX_CROWD, count));
    if (this.targetCount > 0 && !this.loaded) {
      await this.ensureLoaded();
    }
    if (!this.loaded) return;

    const menTarget = Math.ceil(this.targetCount / 2);
    const womenTarget = Math.floor(this.targetCount / 2);
    const targets = [menTarget, womenTarget];

    this.batches.forEach((b, bIdx) => {
      b.activeCount = Math.min(targets[bIdx], b.slots.length);
      b.iMesh.visible = b.activeCount > 0;
      for (let i = 0; i < b.iMesh.instances.length; i++) {
        b.iMesh.instances[i].visible = i < b.activeCount;
      }
      // Prime bone matrices immediately so zero T-pose on first visible frame
      if (b.activeCount > 0) this._updateBatch(b);
    });
  }

  setBpm(bpm) {
    this.bpm = bpm;
  }

  setMoveMode(mode) {
    if (!['groove', 'drop', 'handsUp'].includes(mode) || mode === this.moveMode) return;
    this.moveMode = mode;
    for (const b of this.batches) {
      if (b.activeKey === mode) continue;
      for (const [k, obj] of Object.entries(b.actions)) {
        if (k === mode) {
          obj.action.reset().play();
        } else {
          obj.action.stop();
        }
      }
      b.activeKey = mode;
    }
  }

  _updateBatch(b) {
    const active = b.actions[b.activeKey];
    const beatsPerSec = this.bpm / 60;
    const cyclesPerSec = beatsPerSec / active.beats;
    const dur = Math.max(0.1, active.duration);

    for (let i = 0; i < b.activeCount; i++) {
      const inst = b.iMesh.instances[i];
      const phase = b.slots[i].phase;
      const t = ((this.elapsed * cyclesPerSec + phase) % 1) * dur;
      b.mixer.setTime(t);
      inst.updateBones(true);
    }
  }

  update(dt) {
    if (!this.loaded || this.targetCount <= 0) return;
    this.elapsed += dt;
    for (const b of this.batches) {
      if (b.activeCount > 0) {
        this._updateBatch(b);
      }
    }
  }

  getActiveTriangles() {
    return this.targetCount * this.perInstanceTris;
  }
}
