/**
 * Stage FX & Lighting Stress Controller (BARE vs FULL STAGE FX)
 *
 * - BARE: Neutral dark reflective floor + 3 high-contrast rim/booth lights (pure baseline)
 * - FULL STAGE FX: HDR Bloom, volumetric spotlight/laser haze cones, live planar Reflector floor,
 *   shadow-casting moving spotlights, and beat-reactive strobe pulses.
 */
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export class StageFXRig {
  constructor(scene, renderer) {
    this.scene = scene;
    this.renderer = renderer;
    this.fullFx = false;
    this.elapsed = 0;

    // Neutral studio PMREM environment so PBR metals, chrome, and smoked glass reflect realistically
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.55;
    pmrem.dispose();

    scene.background = new THREE.Color(0x040509);
    scene.fog = new THREE.FogExp2(0x040509, 0.022);

    this.bareGroup = new THREE.Group();
    this.bareGroup.name = 'StageBareBaseline';
    scene.add(this.bareGroup);

    this.fxGroup = new THREE.Group();
    this.fxGroup.name = 'StageFullTouringFX';
    this.fxGroup.visible = false;
    scene.add(this.fxGroup);

    this._buildBareBaseline();
    this._buildFullTouringFX();
  }

  _buildBareBaseline() {
    // Dark specular baseline floor
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(36, 36),
      new THREE.MeshStandardMaterial({
        color: 0x0a0c12,
        roughness: 0.24,
        metalness: 0.65,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.bareGroup.add(floor);
    this.bareFloor = floor;

    // Subtle spatial calibration grid lines (helps spot foot-sliding!)
    const grid = new THREE.GridHelper(24, 24, 0x1a2838, 0x101622);
    grid.position.y = 0.004;
    grid.material.transparent = true;
    grid.material.opacity = 0.45;
    this.bareGroup.add(grid);

    // 3 high-contrast baseline studio/rim lights
    const hemi = new THREE.HemisphereLight(0x88b4ff, 0x10121c, 0.55);
    this.bareGroup.add(hemi);

    const key = new THREE.DirectionalLight(0xeef6ff, 1.55);
    key.position.set(4.5, 8.5, 5.5);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 28;
    key.shadow.camera.left = -8;
    key.shadow.camera.right = 8;
    key.shadow.camera.top = 8;
    key.shadow.camera.bottom = -8;
    key.shadow.bias = -0.0005;
    this.bareGroup.add(key);
    this.keyLight = key;

    const rimCyan = new THREE.DirectionalLight(0x00e5ff, 1.45);
    rimCyan.position.set(-5.5, 5.0, -7.0);
    this.bareGroup.add(rimCyan);

    const rimMagenta = new THREE.DirectionalLight(0xff2a88, 1.25);
    rimMagenta.position.set(5.5, 4.2, -6.5);
    this.bareGroup.add(rimMagenta);
  }

  _buildFullTouringFX() {
    // 1. Live planar mirror Reflector floor (real touring GPU reflection cost!)
    const reflector = new Reflector(new THREE.PlaneGeometry(24, 24), {
      clipBias: 0.003,
      textureWidth: 512,
      textureHeight: 512,
      color: 0x3b4458,
    });
    reflector.rotation.x = -Math.PI / 2;
    reflector.position.y = 0.003;
    this.fxGroup.add(reflector);
    this.reflector = reflector;

    // Translucent glossy dark overlay over reflector so reflections look like polished touring acrylic
    const overlay = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 24),
      new THREE.MeshStandardMaterial({
        color: 0x05070d,
        roughness: 0.14,
        metalness: 0.5,
        transparent: true,
        opacity: 0.62,
      })
    );
    overlay.rotation.x = -Math.PI / 2;
    overlay.position.y = 0.006;
    overlay.receiveShadow = true;
    this.fxGroup.add(overlay);

    // 2. Overhead truss bar + 4 moving shadow-casting spotlights with volumetric haze cones
    const trussMat = new THREE.MeshStandardMaterial({ color: 0x151922, roughness: 0.4, metalness: 0.85 });
    const truss = new THREE.Mesh(new THREE.BoxGeometry(14, 0.22, 0.22), trussMat);
    truss.position.set(0, 6.8, -4.8);
    this.fxGroup.add(truss);

    // Rear giant touring LED wall frame behind DJ
    const ledFrame = new THREE.Mesh(
      new THREE.PlaneGeometry(13.5, 5.2),
      new THREE.MeshStandardMaterial({
        color: 0x070a14,
        emissive: 0x091628,
        emissiveIntensity: 1.0,
        roughness: 0.3,
      })
    );
    ledFrame.position.set(0, 3.2, -7.8);
    this.fxGroup.add(ledFrame);
    this.ledWallMat = ledFrame.material;

    // Accent vertical LED light bars flanking the back wall
    this.ledBars = [];
    for (let i = -3; i <= 3; i++) {
      const barMat = new THREE.MeshStandardMaterial({
        color: 0x111622,
        emissive: i % 2 === 0 ? 0x00d8f5 : 0xff227a,
        emissiveIntensity: 1.15,
      });
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 4.6, 0.08), barMat);
      bar.position.set(i * 1.95, 3.0, -7.68);
      this.fxGroup.add(bar);
      this.ledBars.push(barMat);
    }

    // 4 Moving Head Spotlights + Volumetric Haze Cones
    this.movingSpots = [];
    const spotColors = [0x00d8ff, 0xff2288, 0x7a4dff, 0x00f0c8];
    for (let i = 0; i < 4; i++) {
      const x = -4.5 + i * 3.0;
      const pivot = new THREE.Group();
      pivot.position.set(x, 6.65, -4.6);

      const spot = new THREE.SpotLight(spotColors[i], 32, 22, Math.PI / 6.5, 0.58, 1.45);
      spot.castShadow = i < 2; // 2 shadow-casting moving spots to stress shadow map passes
      if (spot.castShadow) {
        spot.shadow.mapSize.set(512, 512);
        spot.shadow.bias = -0.0008;
      }
      spot.target.position.set(x * 0.4, 0, 1.5);
      this.fxGroup.add(spot.target);
      pivot.add(spot);

      // Volumetric haze cone
      const coneGeo = new THREE.ConeGeometry(2.1, 10.5, 20, 1, true);
      coneGeo.translate(0, -5.25, 0);
      const coneMat = new THREE.MeshBasicMaterial({
        color: spotColors[i],
        transparent: true,
        opacity: 0.052,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const cone = new THREE.Mesh(coneGeo, coneMat);
      pivot.add(cone);

      this.fxGroup.add(pivot);
      this.movingSpots.push({ pivot, spot, target: spot.target, cone, coneMat, baseX: x, phase: i * 1.4 });
    }

    // 3. Laser fan beams sweeping overhead
    this.laserGroup = new THREE.Group();
    this.laserGroup.position.set(0, 5.2, -7.2);
    this.laserMats = [];
    for (let i = -4; i <= 4; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0x00e0ff : 0xff2b8c,
        transparent: true,
        opacity: 0.18,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.04, 18, 6, 1, true), mat);
      beam.geometry.translate(0, -9, 0);
      beam.rotation.x = Math.PI * 0.42;
      beam.rotation.z = i * 0.13;
      this.laserGroup.add(beam);
      this.laserMats.push(mat);
    }
    this.fxGroup.add(this.laserGroup);

    // 4. Beat-reactive strobe flash light
    this.strobeLight = new THREE.PointLight(0xd8ecff, 0, 20, 1.4);
    this.strobeLight.position.set(0, 6.2, -2.5);
    this.fxGroup.add(this.strobeLight);
  }

  setFullFx(enabled) {
    this.fullFx = enabled;
    this.fxGroup.visible = enabled;
    this.bareFloor.visible = !enabled;
    this.scene.fog.density = enabled ? 0.032 : 0.018;
    this.scene.environmentIntensity = enabled ? 0.65 : 0.55;
  }

  update(dt, beatPhase, beatIndex) {
    if (!this.fullFx) return;
    this.elapsed += dt;

    const kick = Math.pow(1 - beatPhase, 3.0);

    // Sweep moving spotlights & volumetric cones
    for (const s of this.movingSpots) {
      const tx = s.baseX * 0.45 + Math.sin(this.elapsed * 0.9 + s.phase) * 2.8;
      const tz = 1.2 + Math.cos(this.elapsed * 0.65 + s.phase) * 2.4;
      s.target.position.set(tx, 0, tz);
      s.pivot.lookAt(tx, 0, tz);
      // Cone points along -Y so rotate +90deg on X after lookAt (+Z)
      s.cone.rotation.x = Math.PI / 2;
      s.spot.intensity = 26 + kick * 20;
      s.coneMat.opacity = 0.045 + kick * 0.035;
    }

    // Sweep laser fan
    this.laserGroup.rotation.x = Math.sin(this.elapsed * 1.1) * 0.14;
    this.laserGroup.rotation.y = Math.cos(this.elapsed * 0.7) * 0.18;
    for (const m of this.laserMats) {
      m.opacity = 0.14 + kick * 0.16;
    }

    // LED bars pulse on beat
    this.ledBars.forEach((m, i) => {
      const active = (i + beatIndex) % 2 === 0;
      m.emissiveIntensity = active ? 1.05 + kick * 1.15 : 0.55;
    });
    this.ledWallMat.emissiveIntensity = 0.5 + kick * 0.45;

    // Subtle crisp strobe punch on Beat 1 (every 4th beat)
    const isBeat1 = beatIndex % 4 === 0 && beatPhase < 0.12;
    this.strobeLight.intensity = isBeat1 ? 18 * (1 - beatPhase / 0.12) : 0;
  }
}
