/**
 * Character Complexity Ladder (Tier 1 -> Tier 4) + Tight-Cam DJ Close-Up Rig
 *
 * Strictly realistic adult humans ONLY from verified repos:
 *  - Tier 1 (Light ~6k tris): vovche/humans human_man_mid.glb (dark club material, no shadows/physics)
 *  - Tier 2 (Standard Rigged PBR): met4citizen/TalkingHead brunette.glb / avaturn.glb / avatarsdk.glb
 *  - Tier 3 (Heavy Hero + Physics): met4citizen/TalkingHead mpfb.glb (lazy-loaded 36.8MB) + DynamicBones
 *  - Tier 4 (Photoreal Gaussian Splat Ceiling): naruya/gvrm sample.gvrm + SparkRenderer
 *  - DJ Close-Up Modes: PBR_GLB, GVRM_SPLAT, RIM_SILHOUETTE, MATTE_NOIR, LIQUID_CHROME, SMOKED_GLASS
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { SparkRenderer } from '@sparkjsdev/spark';
import { GVRMLoader } from '../vendor/three-gvrm.mjs';
import { DynamicBones } from 'talkinghead/dynamicbones';
import {
  ALL_LAYERS,
  HEAD,
  ARMS,
  DancerMotionController,
  buildSeamlessMoveBank,
  canonicalBoneName,
} from './motionEngine.js?v=5';

const REMOTE_ASSETS = {
  avaturn: 'https://cdn.jsdelivr.net/gh/met4citizen/TalkingHead@main/avatars/avaturn.glb',
  avatarsdk: 'https://cdn.jsdelivr.net/gh/met4citizen/TalkingHead@main/avatars/avatarsdk.glb',
  mpfb: 'https://raw.githubusercontent.com/met4citizen/TalkingHead/main/avatars/mpfb.glb',
};

// DynamicBones config straight from met4citizen/TalkingHead siteconfig.js for mpfb.glb
const MPFB_DYNAMIC_BONES = [
  {
    bone: 'LeftBreast',
    type: 'point',
    stiffness: 600,
    damping: 20,
    deltaLocal: [0, 0.01, 0],
    deltaWorld: [0, -0.02, 0],
    limits: [[-0.02, 0.02], [-0.02, 0.06], [-0.02, 0.02], [-0.5, 0.5]],
  },
  {
    bone: 'RightBreast',
    type: 'point',
    stiffness: 600,
    damping: 20,
    deltaLocal: [0, 0.01, 0],
    deltaWorld: [0, -0.02, 0],
    limits: [[-0.02, 0.02], [-0.02, 0.06], [-0.02, 0.02], [-0.5, 0.5]],
  },
  { bone: 'Ponytail1', type: 'mix2', stiffness: 100, damping: 4, limits: [null, null, [null, 0.02], null], pivot: true },
  { bone: 'Ponytail2', type: 'mix2', stiffness: 150, damping: 4, limits: [null, null, [null, 0.01], null] },
  { bone: 'Ponytail3', type: 'mix2', stiffness: 200, damping: 4, limits: [null, null, [null, 0.01], null] },
];

// Non-clone stage formation slots (position, facing yaw, scale, beat phase offset)
const MAIN_SLOTS = [
  { x: 0.0, z: 0.35, yaw: 0.06, scale: 1.0, phase: 0.0 },
  { x: -1.75, z: 1.1, yaw: 0.28, scale: 0.96, phase: 0.31 },
  { x: 1.75, z: 1.1, yaw: -0.26, scale: 1.03, phase: 0.64 },
  { x: -3.2, z: 2.1, yaw: 0.42, scale: 0.98, phase: 0.17 },
  { x: 0.0, z: 2.35, yaw: -0.08, scale: 1.04, phase: 0.49 },
  { x: 3.2, z: 2.1, yaw: -0.38, scale: 0.95, phase: 0.82 },
];

// Dark streetwear/club palette for Tier 1 material styling
const T1_CLUB_COLORS = [0x1d2028, 0x25222c, 0x1a242c, 0x282124, 0x20262b, 0x222029];

function countMeshTriangles(root) {
  let tris = 0;
  root.traverse((o) => {
    if (o.isMesh && o.geometry && o.visible) {
      const idx = o.geometry.index;
      const pos = o.geometry.attributes?.position;
      if (idx) tris += idx.count / 3;
      else if (pos) tris += pos.count / 3;
    }
  });
  return Math.round(tris);
}

/**
 * Normalize a loaded avatar's feet flush to y = 0 and scale to realistic adult height (~1.72m).
 */
function normalizeGroundAndHeight(root, targetHeight = 1.72) {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  box.getSize(size);
  if (size.y > 0.2) {
    const s = targetHeight / size.y;
    root.scale.multiplyScalar(s);
    root.updateMatrixWorld(true);
    box.setFromObject(root);
  }
  root.position.y -= box.min.y;
  root.updateMatrixWorld(true);
}

/**
 * Build a clean dark studio-headphone accessory (NOT a human body—strictly DJ booth prop)
 * parented to the real .glb DJ's Head bone.
 */
function createDJHeadphonesAccessory() {
  const g = new THREE.Group();
  g.name = 'DJStudioHeadphones';
  const matteBlack = new THREE.MeshStandardMaterial({ color: 0x0e1015, roughness: 0.35, metalness: 0.72 });
  const padMat = new THREE.MeshStandardMaterial({ color: 0x171920, roughness: 0.85, metalness: 0.1 });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0x00e5ff,
    emissive: 0x00d4ff,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });

  // Headband arc
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.011, 10, 28, Math.PI * 1.06), matteBlack);
  band.rotation.z = -Math.PI * 0.03;
  band.position.set(0, 0.105, -0.008);
  g.add(band);

  // Left & Right earcups
  for (const side of [-1, 1]) {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.045, 0.026, 20), matteBlack);
    cup.rotation.z = Math.PI / 2;
    cup.position.set(side * 0.104, 0.072, -0.008);
    g.add(cup);

    const pad = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.012, 10, 20), padMat);
    pad.rotation.y = Math.PI / 2;
    pad.position.set(side * 0.091, 0.072, -0.008);
    g.add(pad);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.003, 8, 20), accentMat);
    ring.rotation.y = Math.PI / 2;
    ring.position.set(side * 0.118, 0.072, -0.008);
    g.add(ring);
  }
  return g;
}

/**
 * Create avant-garde editorial shader override materials for the tight-cam DJ .glb rig.
 */
function createEditorialMaterial(mode, origMat) {
  if (mode === 'RIM_SILHOUETTE') {
    const mat = new THREE.MeshStandardMaterial({
      color: 0x05060a,
      roughness: 0.78,
      metalness: 0.25,
      emissive: 0x000000,
    });
    mat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <dithering_fragment>',
        `
        vec3 viewDirRim = normalize(vViewPosition);
        float fresnel = pow(1.0 - clamp(abs(dot(normalize(normal), viewDirRim)), 0.0, 1.0), 3.0);
        vec3 rimCol = mix(vec3(0.0, 0.88, 1.0), vec3(1.0, 0.16, 0.62), smoothstep(-0.3, 0.6, normal.x));
        gl_FragColor.rgb += rimCol * fresnel * 1.25;
        #include <dithering_fragment>
        `
      );
    };
    mat.customProgramCacheKey = () => 'editorial-rim-silhouette-v2';
    return mat;
  }

  if (mode === 'MATTE_NOIR') {
    return new THREE.MeshStandardMaterial({
      color: 0x0c0d12,
      roughness: 0.92,
      metalness: 0.08,
      normalMap: origMat?.normalMap || null,
      normalScale: new THREE.Vector2(0.85, 0.85),
    });
  }

  if (mode === 'LIQUID_CHROME') {
    return new THREE.MeshStandardMaterial({
      color: 0xbac4d4,
      roughness: 0.07,
      metalness: 1.0,
      envMapIntensity: 1.45,
      normalMap: origMat?.normalMap || null,
      normalScale: new THREE.Vector2(0.5, 0.5),
    });
  }

  if (mode === 'SMOKED_GLASS') {
    return new THREE.MeshPhysicalMaterial({
      color: 0x0b131c,
      roughness: 0.08,
      metalness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      transparent: true,
      opacity: 0.74,
      reflectivity: 1.0,
      envMapIntensity: 1.65,
      emissive: 0x03131c,
      emissiveIntensity: 0.25,
    });
  }

  return origMat;
}

export class StageRigManager {
  constructor(scene, renderer, onStatus = () => {}) {
    this.scene = scene;
    this.renderer = renderer;
    this.onStatus = onStatus;

    this.gltfLoader = new GLTFLoader();
    this.fbxLoader = new FBXLoader();

    // Shared SparkRenderer mounted once when Tier 4 or DJ Splat is activated
    this.sparkRenderer = null;

    this.mainGroup = new THREE.Group();
    this.mainGroup.name = 'MainDancersHost';
    this.scene.add(this.mainGroup);

    this.djGroup = new THREE.Group();
    this.djGroup.name = 'BoothDJHost';
    this.scene.add(this.djGroup);

    // Asset caches (lazy-loaded & reused)
    this.cache = {
      t1MidGltf: null,
      t2Gltfs: {}, // brunette, avaturn, avatarsdk
      t3MpfbGltf: null,
      cmuClips: null, // native vovche/humans CMU clips (Tier 1 ONLY)
      mixamoClips: null, // native Mixamo FBX clips (Tier 2/3 & DJ ONLY)
    };

    // Active runtime state
    this.tier = 2; // 1 | 2 | 3 | 4
    this.mainCount = 3; // 0 | 1 | 3 | 6
    this.djMode = 'PBR_GLB'; // PBR_GLB | GVRM_SPLAT | RIM_SILHOUETTE | MATTE_NOIR | LIQUID_CHROME | SMOKED_GLASS
    this.bpm = 124;
    this.layerMask = ALL_LAYERS;
    this.moveKey = 'groove';
    this.fullStageFx = false;

    // Live instances for update loop
    this.mainControllers = []; // DancerMotionController[]
    this.mainDynamicBones = []; // DynamicBones[]
    this.mainGvrms = []; // GVRM[]
    this.djController = null;
    this.djGvrm = null;
    this.djGlbRoot = null;
    this.djOrigMaterials = new Map(); // Mesh -> Material|Material[]

    // Telemetry counters
    this.mainTriangles = 0;
    this.djTriangles = 0;
    this.activeSplatCount = 0;

    // Build clean dark DJ booth deck at z = -5.0
    this._buildDJBooth();
  }

  _buildDJBooth() {
    const booth = new THREE.Group();
    booth.name = 'TouringDJBooth';
    booth.position.set(0, 0, -5.0);

    const obsidian = new THREE.MeshStandardMaterial({
      color: 0x0b0d13,
      roughness: 0.34,
      metalness: 0.72,
    });
    const deckTopMat = new THREE.MeshStandardMaterial({
      color: 0x111520,
      roughness: 0.22,
      metalness: 0.82,
    });

    // Main monolith desk (height 1.06m so DJ chest/arms/hands frame cleanly in BOOTH TIGHT)
    const desk = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.06, 0.78), obsidian);
    desk.position.set(0, 0.53, 0);
    desk.castShadow = true;
    desk.receiveShadow = true;
    booth.add(desk);

    // Recessed riser slab
    const riser = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.14, 1.9), obsidian);
    riser.position.set(0, 0.07, -0.45);
    riser.receiveShadow = true;
    booth.add(riser);

    // Front glowing light strip
    const frontStrip = new THREE.Mesh(
      new THREE.BoxGeometry(2.44, 0.025, 0.03),
      new THREE.MeshStandardMaterial({
        color: 0x00c8e6,
        emissive: 0x00d8f5,
        emissiveIntensity: 1.4,
        roughness: 0.2,
      })
    );
    frontStrip.position.set(0, 0.96, 0.395);
    booth.add(frontStrip);

    // Dual CDJ jog-wheel decks + central mixer console with subtle upward glow
    const mixer = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.36), deckTopMat);
    mixer.position.set(0, 1.085, 0.02);
    booth.add(mixer);

    const mixerMeters = new THREE.Mesh(
      new THREE.PlaneGeometry(0.28, 0.2),
      new THREE.MeshStandardMaterial({
        color: 0x00b8d4,
        emissive: 0x00b8e6,
        emissiveIntensity: 1.1,
        roughness: 0.25,
      })
    );
    mixerMeters.rotation.x = -Math.PI / 2;
    mixerMeters.position.set(0, 1.112, 0.02);
    booth.add(mixerMeters);

    for (const side of [-1, 1]) {
      const cdj = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.055, 0.4), deckTopMat);
      cdj.position.set(side * 0.56, 1.085, 0.02);
      booth.add(cdj);

      const jog = new THREE.Mesh(
        new THREE.TorusGeometry(0.105, 0.009, 10, 28),
        new THREE.MeshStandardMaterial({
          color: 0x00d0e8,
          emissive: 0x00c8e6,
          emissiveIntensity: 1.45,
        })
      );
      jog.rotation.x = Math.PI / 2;
      jog.position.set(side * 0.56, 1.116, 0.06);
      booth.add(jog);
    }

    // Upward console bounce light illuminating the DJ's face, chin, and hands (calibrated to never clip)
    const consoleBounce = new THREE.PointLight(0x28c8f5, 1.3, 3.2, 1.8);
    consoleBounce.position.set(0, 1.24, -0.08);
    booth.add(consoleBounce);
    this.consoleBounceLight = consoleBounce;

    // Dual colored rim lights behind the DJ for crisp editorial edge separation
    const djRim = new THREE.SpotLight(0xff2c88, 14, 9, Math.PI / 4.2, 0.65, 1.6);
    djRim.position.set(-1.35, 2.75, -1.55);
    djRim.target.position.set(0, 1.55, -0.58);
    booth.add(djRim, djRim.target);

    const djKeyRim = new THREE.SpotLight(0x38d0ff, 13, 9, Math.PI / 4.2, 0.65, 1.6);
    djKeyRim.position.set(1.45, 2.65, -1.35);
    djKeyRim.target.position.set(0, 1.55, -0.58);
    booth.add(djKeyRim, djKeyRim.target);

    this.scene.add(booth);
  }

  _ensureSparkRenderer() {
    if (!this.sparkRenderer) {
      this.sparkRenderer = new SparkRenderer({
        renderer: this.renderer,
        premultipliedAlpha: false,
      });
      this.scene.add(this.sparkRenderer);
    }
  }

  async _ensureCmuClips() {
    if (this.cache.cmuClips) return this.cache.cmuClips;
    if (!this.cache.t1MidGltf) {
      this.onStatus('Loading Tier 1 adult rig & CMU dance clips...');
      this.cache.t1MidGltf = await this.gltfLoader.loadAsync('./assets/human_man_mid.glb');
    }
    this.cache.cmuClips = this.cache.t1MidGltf.animations || [];
    return this.cache.cmuClips;
  }

  async _ensureMixamoClips() {
    if (this.cache.mixamoClips) return this.cache.mixamoClips;
    this.onStatus('Loading Mixamo dance animations...');
    const entries = [];
    for (const [label, url] of [
      ['gvrm_dance', './assets/gvrm_dance.fbx'],
      ['talkinghead_dance', './assets/talkinghead_dance.fbx'],
    ]) {
      const fbx = await this.fbxLoader.loadAsync(url);
      fbx.updateMatrixWorld(true);
      for (const c of fbx.animations || []) {
        const clone = c.clone();
        clone.name = `${label}_${c.name || 'clip'}`;
        entries.push({ clip: clone, sourceRoot: fbx });
      }
    }
    this.cache.mixamoClips = entries;
    return entries;
  }

  async _loadTier2Template(variant) {
    if (this.cache.t2Gltfs[variant]) return this.cache.t2Gltfs[variant];
    const url = variant === 'brunette' ? './assets/brunette.glb' : REMOTE_ASSETS[variant];
    this.onStatus(`Loading Tier 2 adult .glb (${variant})...`);
    const gltf = await this.gltfLoader.loadAsync(url);
    this.cache.t2Gltfs[variant] = gltf;
    return gltf;
  }

  async _loadTier3Mpfb() {
    if (this.cache.t3MpfbGltf) return this.cache.t3MpfbGltf;
    this.onStatus('Downloading Tier 3 mpfb.glb (36.8 MB)...');
    const gltf = await this.gltfLoader.loadAsync(REMOTE_ASSETS.mpfb, (ev) => {
      if (ev.total) {
        const pct = Math.min(99, Math.round((ev.loaded / ev.total) * 100));
        this.onStatus(`Downloading Tier 3 mpfb.glb... ${pct}%`);
      }
    });
    this.cache.t3MpfbGltf = gltf;
    return gltf;
  }

  _clearMainDancers() {
    for (const ctrl of this.mainControllers) ctrl.dispose();
    this.mainControllers = [];

    for (const db of this.mainDynamicBones) {
      try { db.dispose(); } catch {}
    }
    this.mainDynamicBones = [];

    for (const g of this.mainGvrms) {
      try { g.dispose(); } catch {}
    }
    this.mainGvrms = [];

    while (this.mainGroup.children.length > 0) {
      this.mainGroup.remove(this.mainGroup.children[0]);
    }
    this.mainTriangles = 0;
  }

  async rebuildMainDancers({ tier = this.tier, count = this.mainCount } = {}) {
    this.tier = tier;
    this.mainCount = count;
    this._clearMainDancers();

    if (count <= 0) {
      this._recomputeSplatCount();
      this.onStatus('Ready');
      return;
    }

    // TIER 4: Photoreal Gaussian Splat Ceiling (naruya/gvrm)
    if (tier === 4) {
      this._ensureSparkRenderer();
      const effectiveCount = Math.min(count, 3); // Testable at 1 or 3 main dancers per spec
      const loader = new GVRMLoader({ shDegree: 2 });
      for (let i = 0; i < effectiveCount; i++) {
        const slot = MAIN_SLOTS[i];
        this.onStatus(`Loading Tier 4 .gvrm splat (${i + 1}/${effectiveCount})...`);
        const avatar = await loader.loadAsync('./assets/sample.gvrm');
        avatar.scene.position.set(slot.x, 0, slot.z);
        avatar.scene.rotation.y = slot.yaw;
        avatar.scene.scale.setScalar(slot.scale);
        this.mainGroup.add(avatar.scene);

        const animUrl = this.moveKey === 'drop' ? './assets/talkinghead_dance.fbx' : './assets/gvrm_dance.fbx';
        const action = await avatar.playAnimation(animUrl, { fade: 0 });
        if (action) {
          const clipDur = action.getClip().duration || 1;
          action.time = (slot.phase * clipDur) % clipDur;
          this._applyGvrmBpm(avatar);
        }
        this.mainGvrms.push(avatar);
      }
      this._recomputeSplatCount();
      this.onStatus(count > 3 ? 'Tier 4 Splat Active (capped at 3 main dancers)' : 'Ready');
      return;
    }

    // Select skeleton-matched clip family (CMU for Tier 1 vovche/humans; Mixamo FBX for Tier 2/3 TalkingHead)
    const clips = tier === 1 ? await this._ensureCmuClips() : await this._ensureMixamoClips();

    // TIER 1 (Light ~6k tris) / TIER 2 (Standard PBR) / TIER 3 (Heavy Hero + DynamicBones)
    let tier3Gltf = null;
    if (tier === 3) {
      tier3Gltf = await this._loadTier3Mpfb();
    }

    const t2Variants = ['brunette', 'avaturn', 'avatarsdk'];

    for (let i = 0; i < count; i++) {
      const slot = MAIN_SLOTS[i];
      let clone = null;

      if (tier === 1) {
        clone = SkeletonUtils.clone(this.cache.t1MidGltf.scene);
        // Dark avant-garde club outfit finish, no shadows
        const clubTint = T1_CLUB_COLORS[i % T1_CLUB_COLORS.length];
        clone.traverse((o) => {
          if (o.isMesh) {
            o.castShadow = false;
            o.receiveShadow = true;
            if (o.material) {
              const m = o.material.clone();
              m.color = new THREE.Color(clubTint);
              m.roughness = 0.62;
              m.metalness = 0.2;
              o.material = m;
            }
          }
        });
      } else if (tier === 2) {
        const variant = count === 1 ? 'brunette' : t2Variants[i % t2Variants.length];
        const gltf = await this._loadTier2Template(variant);
        clone = SkeletonUtils.clone(gltf.scene);
        clone.traverse((o) => {
          if (o.isMesh) {
            o.castShadow = this.fullStageFx;
            o.receiveShadow = true;
          }
        });
      } else if (tier === 3) {
        clone = SkeletonUtils.clone(tier3Gltf.scene);
        clone.traverse((o) => {
          if (o.isMesh) {
            o.castShadow = true;
            o.receiveShadow = true;
          }
        });
      }

      normalizeGroundAndHeight(clone, 1.73 * slot.scale);
      clone.position.x = slot.x;
      clone.position.z = slot.z;
      clone.rotation.y = slot.yaw;
      this.mainGroup.add(clone);

      // Attach TalkingHead DynamicBones physics on Tier 3
      if (tier === 3) {
        try {
          const db = new DynamicBones();
          let armature = clone;
          clone.traverse((o) => {
            if (o.name === 'Armature') armature = o;
          });
          db.setup(this.scene, armature, MPFB_DYNAMIC_BONES);
          this.mainDynamicBones.push(db);
        } catch (err) {
          console.warn('DynamicBones setup skipped for clone:', err);
        }
      }

      // Attach seamless beat-synced motion controller
      const moveBank = buildSeamlessMoveBank(clips, clone);
      const ctrl = new DancerMotionController(clone, moveBank, {
        phaseOffset: slot.phase,
        bpm: this.bpm,
        layerMask: this.layerMask,
      });
      if (this.moveKey !== 'groove') {
        ctrl.transitionTo(this.moveKey, 0.01);
      }
      this.mainControllers.push(ctrl);
      this.mainTriangles += countMeshTriangles(clone);
    }

    this._recomputeSplatCount();
    this.onStatus('Ready');
  }

  _clearDJ() {
    if (this.djController) {
      this.djController.dispose();
      this.djController = null;
    }
    if (this.djGvrm) {
      try { this.djGvrm.dispose(); } catch {}
      this.djGvrm = null;
    }
    this.djGlbRoot = null;
    this.djOrigMaterials.clear();
    while (this.djGroup.children.length > 0) {
      this.djGroup.remove(this.djGroup.children[0]);
    }
    this.djTriangles = 0;
  }

  async setDJMode(mode) {
    this.djMode = mode;

    // If switching between editorial shader overrides on the ALREADY-loaded .glb DJ, swap materials live with zero reload!
    const isGlbMode = mode !== 'GVRM_SPLAT';
    if (isGlbMode && this.djGlbRoot) {
      this._applyDJEditorialShader(mode);
      this._recomputeSplatCount();
      return;
    }

    this._clearDJ();

    if (mode === 'GVRM_SPLAT') {
      this._ensureSparkRenderer();
      this.onStatus('Loading Booth DJ Tier 4 .gvrm splat...');
      const loader = new GVRMLoader({ shDegree: 2 });
      const avatar = await loader.loadAsync('./assets/sample.gvrm');
      // Stand behind the booth riser facing the dancefloor (+Z)
      avatar.scene.position.set(0, 0.14, -5.65);
      avatar.scene.rotation.y = 0;
      this.djGroup.add(avatar.scene);
      await avatar.playAnimation('./assets/gvrm_dance.fbx', { fade: 0 });
      this._applyGvrmBpm(avatar);
      this.djGvrm = avatar;
      this._recomputeSplatCount();
      this.onStatus('Ready');
      return;
    }

    // Load adult PBR .glb DJ (brunette.glb — native Mixamo skeleton)
    const clips = await this._ensureMixamoClips();
    const gltf = await this._loadTier2Template('brunette');
    const dj = SkeletonUtils.clone(gltf.scene);
    normalizeGroundAndHeight(dj, 1.76);
    dj.position.set(0, 0.14, -5.62);
    dj.rotation.y = 0;

    // Snapshot original PBR materials & enable shadows
    dj.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        this.djOrigMaterials.set(o, o.material);
      }
    });

    // Attach dark studio headphones directly onto the DJ's Head bone
    let headBone = null;
    dj.traverse((o) => {
      if ((o.isBone || o.type === 'Bone') && canonicalBoneName(o.name).toLowerCase() === 'head') {
        headBone = o;
      }
    });
    if (headBone) {
      const hp = createDJHeadphonesAccessory();
      headBone.add(hp);
    }

    this.djGroup.add(dj);
    this.djGlbRoot = dj;
    this._applyDJEditorialShader(mode);
    this.djTriangles = countMeshTriangles(dj);

    // Upper-body DJ booth groove (HEAD | ARMS locked to BPM so legs stay planted behind console)
    const moveBank = buildSeamlessMoveBank(clips, dj);
    this.djController = new DancerMotionController(dj, moveBank, {
      phaseOffset: 0.12,
      bpm: this.bpm,
      layerMask: HEAD | ARMS,
    });

    this._recomputeSplatCount();
    this.onStatus('Ready');
  }

  _applyDJEditorialShader(mode) {
    if (!this.djGlbRoot) return;
    for (const [mesh, origMat] of this.djOrigMaterials.entries()) {
      if (mode === 'PBR_GLB') {
        mesh.material = origMat;
      } else {
        const refOrig = Array.isArray(origMat) ? origMat[0] : origMat;
        mesh.material = createEditorialMaterial(mode, refOrig);
      }
    }
  }

  _applyGvrmBpm(avatar) {
    if (!avatar?.action) return;
    const baseBpm = 120;
    avatar.action.setEffectiveTimeScale(this.bpm / baseBpm);
  }

  _recomputeSplatCount() {
    let total = 0;
    for (const g of this.mainGvrms) {
      total += g?.splats?.numSplats || 0;
    }
    if (this.djGvrm) {
      total += this.djGvrm?.splats?.numSplats || 0;
    }
    this.activeSplatCount = total;
  }

  setBpm(bpm) {
    this.bpm = bpm;
    for (const ctrl of this.mainControllers) ctrl.setBpm(bpm);
    if (this.djController) this.djController.setBpm(bpm);
    for (const g of this.mainGvrms) this._applyGvrmBpm(g);
    if (this.djGvrm) this._applyGvrmBpm(this.djGvrm);
  }

  setLayerMask(mask) {
    this.layerMask = mask;
    for (const ctrl of this.mainControllers) ctrl.setLayerMask(mask);
  }

  setFullStageFx(enabled) {
    this.fullStageFx = enabled;
    // Update Tier 2 castShadow flag dynamically when FX toggles
    if (this.tier === 2) {
      this.mainGroup.traverse((o) => {
        if (o.isMesh) o.castShadow = enabled;
      });
    }
  }

  triggerDropTransition() {
    const order = ['groove', 'drop', 'handsUp'];
    const next = order[(order.indexOf(this.moveKey) + 1) % order.length];
    this.moveKey = next;

    for (const ctrl of this.mainControllers) {
      ctrl.transitionTo(next, 0.32);
    }
    if (this.djController) {
      this.djController.transitionTo(next, 0.32);
    }
    // Also crossfade Tier 4 .gvrm avatars between gvrm_dance & talkinghead_dance
    const animUrl = next === 'drop' ? './assets/talkinghead_dance.fbx' : './assets/gvrm_dance.fbx';
    for (const g of this.mainGvrms) {
      g.playAnimation(animUrl, { fade: 0.32 }).then(() => this._applyGvrmBpm(g)).catch(() => {});
    }
    if (this.djGvrm) {
      this.djGvrm.playAnimation(animUrl, { fade: 0.32 }).then(() => this._applyGvrmBpm(this.djGvrm)).catch(() => {});
    }
    return next;
  }

  snapBeatOne() {
    for (const ctrl of this.mainControllers) ctrl.snapToBeatOne();
    if (this.djController) this.djController.snapToBeatOne();
  }

  update(dt, beatPhase) {
    for (const ctrl of this.mainControllers) ctrl.update(dt);
    for (const db of this.mainDynamicBones) {
      try { db.update(dt * 1000); } catch {}
    }
    if (this.djController) this.djController.update(dt);

    for (const g of this.mainGvrms) {
      try { g.update(dt, this.renderer); } catch {}
    }
    if (this.djGvrm) {
      try { this.djGvrm.update(dt, this.renderer); } catch {}
    }

    // Subtle beat-reactive console bounce light on the DJ's face
    if (this.consoleBounceLight) {
      const pulse = Math.pow(1 - beatPhase, 2.2);
      this.consoleBounceLight.intensity = 1.15 + pulse * 0.85;
    }
  }

  getActiveTriangles() {
    return this.mainTriangles + this.djTriangles;
  }

  getActiveSplats() {
    return this.activeSplatCount;
  }

  hasActiveSplats() {
    return this.mainGvrms.length > 0 || this.djGvrm !== null;
  }
}
