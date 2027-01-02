/**
 * Camera Stress Modes:
 *  - STATIC: Front hero inspection (with OrbitControls enabled)
 *  - BOOTH TIGHT: Intimate DJ close-up behind dark console (with OrbitControls enabled)
 *  - ORBIT: Smooth 360° perimeter sweep
 *  - FAST SWOOP: Aggressive crane swoop to expose shader/splat sort stalls & frustum pops
 *  - BEAT CUT: Hard cuts every 4 beats across 5 contrasting angles
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const BEAT_CUT_ANGLES = [
  { name: 'BOOTH TIGHT', pos: [0.32, 1.58, -3.52], target: [0.0, 1.46, -5.58] },
  { name: 'HERO LOW', pos: [-2.4, 0.92, 3.6], target: [0.0, 1.15, 0.4] },
  { name: 'WIDE STAGE', pos: [0.0, 3.8, 9.2], target: [0.0, 1.1, -1.0] },
  { name: 'SIDE RIM', pos: [5.4, 1.65, 1.2], target: [0.0, 1.2, 0.3] },
  { name: 'OVERHEAD CROWD', pos: [-3.8, 6.2, 6.8], target: [0.0, 0.9, -0.5] },
];

export class CameraStressRig {
  constructor(camera, domElement) {
    this.camera = camera;
    this.controls = new OrbitControls(camera, domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.maxPolarAngle = Math.PI * 0.495;
    this.controls.minDistance = 0.9;
    this.controls.maxDistance = 24;

    this.mode = 'STATIC';
    this.elapsed = 0;
    this.lastCutIndex = -1;
    this.setMode('STATIC');
  }

  setMode(mode) {
    this.mode = mode;
    this.lastCutIndex = -1;

    if (mode === 'STATIC') {
      this.controls.enabled = true;
      this.camera.position.set(0.0, 2.15, 7.0);
      this.controls.target.set(0.0, 1.15, -0.8);
      this.controls.update();
    } else if (mode === 'BOOTH TIGHT') {
      this.controls.enabled = true;
      // Tight editorial close-up of DJ head, headphones, shoulders, hands & glowing console
      this.camera.position.set(0.32, 1.56, -3.55);
      this.controls.target.set(0.0, 1.44, -5.6);
      this.controls.update();
    } else {
      this.controls.enabled = false;
    }
  }

  update(dt, beatIndex) {
    this.elapsed += dt;

    if (this.mode === 'STATIC' || this.mode === 'BOOTH TIGHT') {
      this.controls.update();
      return;
    }

    if (this.mode === 'ORBIT') {
      const angle = this.elapsed * 0.34;
      const radius = 6.8;
      this.camera.position.set(
        Math.sin(angle) * radius,
        2.15 + Math.sin(this.elapsed * 0.5) * 0.45,
        Math.cos(angle) * radius - 0.6
      );
      this.camera.lookAt(0, 1.18, -0.5);
      return;
    }

    if (this.mode === 'FAST SWOOP') {
      const t = this.elapsed * 1.45;
      const x = Math.sin(t) * 6.4;
      const y = 0.85 + (Math.sin(t * 1.7) * 0.5 + 0.5) * 4.2;
      const z = Math.cos(t * 0.85) * 6.2 - 0.4;
      this.camera.position.set(x, y, z);
      this.camera.lookAt(Math.sin(t * 0.5) * 0.6, 1.25, -1.2);
      return;
    }

    if (this.mode === 'BEAT CUT') {
      const cutIdx = Math.floor(beatIndex / 4) % BEAT_CUT_ANGLES.length;
      if (cutIdx !== this.lastCutIndex) {
        this.lastCutIndex = cutIdx;
        const shot = BEAT_CUT_ANGLES[cutIdx];
        this.camera.position.set(...shot.pos);
        this.camera.lookAt(...shot.target);
      } else {
        // Subtle push drift inside the cut
        this.camera.position.z -= dt * 0.08;
      }
    }
  }
}
