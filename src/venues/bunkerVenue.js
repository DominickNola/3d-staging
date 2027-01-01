import * as THREE from 'three';
import { resolveAnchors, STAGE_DIMENSIONS, toWorld, vecToWorld } from '../stageSpace.js?v=3';

/**
 * Venue 1: DARK CONCRETE BUNKER
 *
 * Underground brutalist warehouse club:
 * - Solid concrete walls & pilasters strictly outside ±0.90 X/Z (clear of ±0.85 lanes)
 * - Overhead industrial truss beams strictly above y = 0.88 (clear of y = 0.72..0.84 lane)
 * - Concrete DJ monolith <= y = 0.14 (clear below y = 0.19 low lane)
 * - Animated back-wall LED equalizer bars + neon perimeter conduit strips
 */
export function createBunkerVenue() {
  const root = new THREE.Group();
  root.name = 'Venue_Bunker';

  const anchors = resolveAnchors();
  const { halfWidth: hw, height: h, halfDepth: hd } = STAGE_DIMENSIONS;

  // Materials
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0x1a1d24,
    roughness: 0.88,
    metalness: 0.12,
  });
  const darkConcreteMat = new THREE.MeshStandardMaterial({
    color: 0x11141a,
    roughness: 0.75,
    metalness: 0.2,
  });
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x141720,
    roughness: 0.28,
    metalness: 0.45,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x202530,
    roughness: 0.45,
    metalness: 0.85,
  });
  const cyanEmissive = new THREE.MeshStandardMaterial({
    color: 0x00e5ff,
    emissive: 0x00e5ff,
    emissiveIntensity: 1.9,
    roughness: 0.2,
  });
  const crimsonEmissive = new THREE.MeshStandardMaterial({
    color: 0xff2266,
    emissive: 0xff2266,
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });

  // 1. Slick wet-concrete floor (y <= 0, ignored by clearance)
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2.2, hd * 2.2), floorMat);
  floor.name = 'BunkerFloor';
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  floor.userData.ignoreClearance = true;
  root.add(floor);

  // Subtle recessed cyber floor grid + dance floor ring
  const grid = new THREE.GridHelper(hw * 1.9, 18, 0x1c3a4c, 0x141c28);
  grid.position.y = 0.008;
  grid.userData.ignoreClearance = true;
  root.add(grid);

  const floorCenter = vecToWorld(anchors.DANCE_FLOOR.pos);
  const floorRing = new THREE.Mesh(
    new THREE.RingGeometry(4.6, 4.78, 48),
    new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.42, side: THREE.DoubleSide })
  );
  floorRing.rotation.x = -Math.PI / 2;
  floorRing.position.set(floorCenter.x, 0.014, floorCenter.z);
  floorRing.userData.ignoreClearance = true;
  root.add(floorRing);

  // 2. Brutalist Perimeter Walls (outside ±0.96 -> ±11.6m, strictly outside ±10.2m lane limit)
  const wallT = 0.6;
  const wallPos = 11.75; // inner face at 11.45m (nx = 0.954)
  const wallsSpec = [
    { name: 'BackWall',  size: [hw * 2 + wallT, h, wallT], pos: [0, h / 2, -wallPos] },
    { name: 'FrontWall', size: [hw * 2 + wallT, h, wallT], pos: [0, h / 2,  wallPos] },
    { name: 'LeftWall',  size: [wallT, h, hd * 2 + wallT], pos: [-wallPos, h / 2, 0] },
    { name: 'RightWall', size: [wallT, h, hd * 2 + wallT], pos: [ wallPos, h / 2, 0] },
  ];
  for (const w of wallsSpec) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...w.size), concreteMat);
    mesh.name = w.name;
    mesh.position.set(...w.pos);
    root.add(mesh);
  }

  // Ceiling slab (bottom face at 9.7m -> y = 0.97)
  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(hw * 2.1, 0.6, hd * 2.1), darkConcreteMat);
  ceiling.name = 'BunkerCeiling';
  ceiling.position.set(0, 10.0, 0);
  root.add(ceiling);

  // 3. Heavy Brutalist Wall Pilasters & Glowing Vertical Light Strips (inner face >= 10.85m, nx >= 0.90)
  const pilasterCoords = [-8.0, -3.5, 3.5, 8.0];
  const verticalStrips = [];
  for (const side of [-1, 1]) {
    for (const z of pilasterCoords) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.65, h - 0.4, 0.85), darkConcreteMat);
      col.name = `BunkerPilaster_${side > 0 ? 'R' : 'L'}_${z}`;
      col.position.set(side * 11.18, h / 2, z);
      root.add(col);

      // Vertical neon conduit inlaid on pilaster face (inner face at 10.82m -> nx = 0.90)
      const stripMat = (Math.abs(z) > 5 ? cyanEmissive : crimsonEmissive).clone();
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 6.4, 0.08), stripMat);
      strip.name = `BunkerNeonStrip_${side}_${z}`;
      strip.position.set(side * 10.83, 4.4, z);
      root.add(strip);
      verticalStrips.push(stripMat);
    }
  }

  // Corner speaker stacks (strictly in deep corners ±10.95m, well outside ±10.2m lane)
  const speakerPositions = [
    [-10.95, -10.95], [10.95, -10.95],
    [-10.95,  10.95], [10.95,  10.95],
  ];
  speakerPositions.forEach(([sx, sz], i) => {
    const stack = new THREE.Mesh(new THREE.BoxGeometry(0.95, 3.6, 0.95), steelMat);
    stack.name = `BunkerSubStack_${i}`;
    stack.position.set(sx, 1.8, sz);
    root.add(stack);
  });

  // 4. Overhead Industrial Truss Grid (bottom face at y = 8.95m -> ny = 0.895, clear above y = 0.84 high lane!)
  const trussY = 9.2;
  const trussCrossZ = [-8.4, -2.6, 3.2, 8.4];
  for (const tz of trussCrossZ) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(22.4, 0.42, 0.42), steelMat);
    beam.name = `BunkerTrussX_${tz}`;
    beam.position.set(0, trussY, tz);
    root.add(beam);
  }
  for (const tx of [-8.8, 0, 8.8]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 22.4), steelMat);
    beam.name = `BunkerTrussZ_${tx}`;
    beam.position.set(tx, trussY, 0);
    root.add(beam);
  }

  // 5. Recessed Brutalist DJ Monolith at DJ_BOOTH anchor (top at y = 1.32m -> ny = 0.132, safely below yMin = 0.19)
  const boothWorld = vecToWorld(anchors.DJ_BOOTH.pos);
  const boothGroup = new THREE.Group();
  boothGroup.name = 'BunkerDJBooth';
  boothGroup.position.set(boothWorld.x, 0, boothWorld.z);

  const boothDesk = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.28, 1.25), darkConcreteMat);
  boothDesk.name = 'BunkerDJMonolith';
  boothDesk.position.set(0, 0.64, 0);
  boothGroup.add(boothDesk);

  // Glowing front accent slit across the concrete monolith
  const boothGlowMat = cyanEmissive.clone();
  const boothSlit = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.08, 0.06), boothGlowMat);
  boothSlit.name = 'BunkerBoothNeon';
  boothSlit.position.set(0, 0.92, 0.64);
  boothGroup.add(boothSlit);

  // Dual CDJs + Mixer on top of the monolith (max y = 1.42m -> ny = 0.142)
  for (const dx of [-1.05, 1.05]) {
    const cdj = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.11, 0.54), steelMat);
    cdj.name = `BunkerCDJ_${dx > 0 ? 'R' : 'L'}`;
    cdj.position.set(dx, 1.33, 0);
    boothGroup.add(cdj);

    const platter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 0.03, 18),
      cyanEmissive
    );
    platter.name = `BunkerPlatter_${dx > 0 ? 'R' : 'L'}`;
    platter.position.set(dx, 1.40, 0.02);
    boothGroup.add(platter);
  }
  const mixer = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.11, 0.56), steelMat);
  mixer.name = 'BunkerMixer';
  mixer.position.set(0, 1.33, 0);
  boothGroup.add(mixer);

  root.add(boothGroup);

  // 6. Back-Wall LED Equalizer Columns (flush on back wall at z = -11.35m -> nz = -0.945, zero clip!)
  const eqBars = [];
  const eqCount = 15;
  for (let i = 0; i < eqCount; i++) {
    const t = (i / (eqCount - 1)) - 0.5;
    const barMat = new THREE.MeshStandardMaterial({
      color: i % 2 === 0 ? 0x00e5ff : 0xff2266,
      emissive: i % 2 === 0 ? 0x00e5ff : 0xff2266,
      emissiveIntensity: 1.8,
      roughness: 0.25,
    });
    const barGeo = new THREE.BoxGeometry(0.45, 1.0, 0.10);
    barGeo.translate(0, 0.5, 0);
    const bar = new THREE.Mesh(barGeo, barMat);
    bar.name = `BunkerEQ_${i}`;
    bar.position.set(t * 14.0, 1.8, -11.32);
    root.add(bar);
    eqBars.push({ mesh: bar, mat: barMat, idx: i });
  }

  // Ambient bunker lighting (attached to venue root so it swaps with the room)
  const ambient = new THREE.HemisphereLight(0x1f3454, 0x090b10, 0.9);
  root.add(ambient);

  return {
    id: 'BUNKER',
    label: 'Concrete Bunker',
    shortLabel: 'BUNKER',
    tagline: 'Underground Brutalist Warehouse',
    anchors,
    root,
    environment: {
      background: new THREE.Color(0x05070c),
      fog: new THREE.FogExp2(0x06080f, 0.024),
    },
    palette: {
      primary: 0x00e5ff,
      secondary: 0xff2266,
      accent: 0xffb830,
    },
    update(clockState) {
      const t = clockState.totalBeats;
      const pulse = clockState.beatPulse;

      // Animate back-wall LED EQ bars
      eqBars.forEach(({ mesh, mat, idx }) => {
        const wave = 0.5 + 0.5 * Math.sin(t * 1.4 + idx * 0.65);
        const hScale = 0.8 + wave * 3.4 + pulse * 1.9;
        mesh.scale.y = hScale;
        mat.emissiveIntensity = 1.1 + pulse * 1.8;
      });

      // Pulse pilaster strips & booth neon slit
      verticalStrips.forEach((m, i) => {
        const active = (clockState.beatInBar === i % 4) ? 1.0 : 0.35;
        m.emissiveIntensity = 0.7 + active * (0.9 + pulse * 1.4);
      });
      boothGlowMat.emissiveIntensity = 1.2 + pulse * 1.6;
      floorRing.material.opacity = 0.25 + pulse * 0.35;
    },
  };
}
