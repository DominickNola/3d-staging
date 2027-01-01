import * as THREE from 'three';
import { vecToWorld } from './stageSpace.js?v=3';

/**
 * Swappable Beat-Reactive Lighting & FX Rig.
 *
 * Mounts purely onto a venue's RIG_SOCKETS (trussHeads, laserOrigin, floorUplights)
 * so the exact same light show transfers cleanly between Concrete Bunker,
 * Open-Air Terrace, or any future club without breaking.
 */
export function createLightingRig() {
  const root = new THREE.Group();
  root.name = 'LightingRig';

  const state = {
    intensityMode: 'HIGH', // 'HIGH' | 'CHILL' | 'STROBE'
    palette: {
      primary: new THREE.Color(0x00e5ff),
      secondary: new THREE.Color(0xff2ec7),
      accent: new THREE.Color(0xffcc40),
    },
  };

  // Hero lighting for the dance floor & DJ booth (ensures characters pop in every venue)
  const heroKeyLight = new THREE.SpotLight(0x88f0ff, 90, 26, Math.PI * 0.28, 0.55, 1.4);
  heroKeyLight.position.set(2.5, 8.8, 5.5);
  heroKeyLight.target.position.set(0, 1.1, 1.6);
  root.add(heroKeyLight, heroKeyLight.target);

  const heroRimLight = new THREE.SpotLight(0xff3ee0, 75, 24, Math.PI * 0.30, 0.6, 1.4);
  heroRimLight.position.set(-3.5, 7.5, -5.5);
  heroRimLight.target.position.set(0, 1.2, 1.4);
  root.add(heroRimLight, heroRimLight.target);

  const boothSpot = new THREE.PointLight(0x00e5ff, 26, 14, 1.6);
  boothSpot.position.set(0, 3.2, -8.5);
  root.add(boothSpot);

  const strobeLight = new THREE.PointLight(0xffffff, 0, 32, 1.2);
  strobeLight.position.set(0, 8.8, -1.5);
  root.add(strobeLight);

  // Moving-head fixture array (mounted on RIG_SOCKETS.trussHeads)
  const movingHeads = [];
  const headGroup = new THREE.Group();
  headGroup.name = 'MovingHeads';
  root.add(headGroup);

  // Laser fan group (mounted on RIG_SOCKETS.laserOrigin)
  const laserGroup = new THREE.Group();
  laserGroup.name = 'LaserFan';
  const laserBeams = [];
  const laserCount = 9;
  const laserMat = new THREE.MeshBasicMaterial({
    color: 0x00f5ff,
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const laserGeo = new THREE.PlaneGeometry(0.11, 18);
  laserGeo.translate(0, -9, 0);

  for (let i = 0; i < laserCount; i++) {
    const beam = new THREE.Mesh(laserGeo, laserMat);
    beam.userData.ignoreClearance = true;
    const spread = ((i / (laserCount - 1)) - 0.5) * 1.15;
    beam.rotation.z = spread;
    laserGroup.add(beam);
    laserBeams.push({ mesh: beam, baseSpread: spread });
  }
  root.add(laserGroup);

  // Perimeter floor uplights (mounted on RIG_SOCKETS.floorUplights)
  const uplights = [];
  const uplightGroup = new THREE.Group();
  uplightGroup.name = 'FloorUplights';
  root.add(uplightGroup);

  function buildHeadFixture(index) {
    const pivot = new THREE.Group();

    // Compact dark yoke housing above high lane
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.26, 0.36, 10),
      new THREE.MeshStandardMaterial({ color: 0x151822, roughness: 0.4, metalness: 0.8 })
    );
    body.userData.ignoreClearance = true;
    pivot.add(body);

    // Glowing lens disk
    const lensMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff });
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.18, 12), lensMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.y = -0.19;
    lens.userData.ignoreClearance = true;
    pivot.add(lens);

    // Soft additive volumetric beam cone
    const coneGeo = new THREE.ConeGeometry(1.55, 11.5, 16, 1, true);
    coneGeo.translate(0, -5.75, 0);
    const coneMat = new THREE.MeshBasicMaterial({
      color: 0x00e5ff,
      transparent: true,
      opacity: 0.085,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const cone = new THREE.Mesh(coneGeo, coneMat);
    cone.position.y = -0.18;
    cone.userData.ignoreClearance = true;
    pivot.add(cone);

    return { pivot, lensMat, coneMat, index };
  }

  function buildUplightFixture() {
    const group = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({
      color: 0x00e5ff,
      transparent: true,
      opacity: 0.14,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const glow = new THREE.Mesh(new THREE.ConeGeometry(1.1, 4.2, 12, 1, true), mat);
    glow.rotation.x = Math.PI; // point upward
    glow.position.y = 2.1;
    glow.userData.ignoreClearance = true;
    group.add(glow);

    const pod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.22, 0.12, 8),
      new THREE.MeshBasicMaterial({ color: 0x00e5ff })
    );
    pod.position.y = 0.06;
    pod.userData.ignoreClearance = true;
    group.add(pod);

    return { group, mat, podMat: pod.material };
  }

  /**
   * Mount the lighting rig onto a venue's resolved anchors & palette.
   */
  function mountToVenue(anchors, venuePalette) {
    if (venuePalette) {
      if (venuePalette.primary !== undefined) state.palette.primary.set(venuePalette.primary);
      if (venuePalette.secondary !== undefined) state.palette.secondary.set(venuePalette.secondary);
      if (venuePalette.accent !== undefined) state.palette.accent.set(venuePalette.accent);
    }

    // Re-aim hero lights at venue's DANCE_FLOOR & DJ_BOOTH
    const floorWorld = vecToWorld(anchors.DANCE_FLOOR.pos);
    const boothWorld = vecToWorld(anchors.DJ_BOOTH.pos);
    heroKeyLight.target.position.set(floorWorld.x, 1.1, floorWorld.z);
    heroRimLight.target.position.set(floorWorld.x, 1.3, floorWorld.z);
    boothSpot.position.set(boothWorld.x, 3.2, boothWorld.z + 0.8);

    // Mount moving heads onto RIG_SOCKETS.trussHeads
    headGroup.clear();
    movingHeads.length = 0;
    const headSockets = anchors.RIG_SOCKETS.trussHeads || [];
    headSockets.forEach((normPos, i) => {
      const fixture = buildHeadFixture(i);
      vecToWorld(normPos, fixture.pivot.position);
      headGroup.add(fixture.pivot);
      movingHeads.push(fixture);
    });

    // Mount laser fan onto RIG_SOCKETS.laserOrigin
    vecToWorld(anchors.RIG_SOCKETS.laserOrigin, laserGroup.position);

    // Mount perimeter uplights onto RIG_SOCKETS.floorUplights
    uplightGroup.clear();
    uplights.length = 0;
    const upSockets = anchors.RIG_SOCKETS.floorUplights || [];
    upSockets.forEach((normPos) => {
      const up = buildUplightFixture();
      vecToWorld(normPos, up.group.position);
      uplightGroup.add(up.group);
      uplights.push(up);
    });
  }

  function cycleIntensity() {
    const modes = ['HIGH', 'STROBE', 'CHILL'];
    const idx = modes.indexOf(state.intensityMode);
    state.intensityMode = modes[(idx + 1) % modes.length];
    return state.intensityMode;
  }

  function update(clockState) {
    const t = clockState.totalBeats;
    const pulse = clockState.beatPulse;
    const downbeat = clockState.downbeatPulse;
    const isChill = state.intensityMode === 'CHILL';
    const isStrobe = state.intensityMode === 'STROBE';
    const mul = isChill ? 0.45 : isStrobe ? 1.35 : 1.0;

    // Color cycling between primary & secondary across bars
    const swapBar = clockState.totalBars % 2 === 1;
    const colA = swapBar ? state.palette.secondary : state.palette.primary;
    const colB = swapBar ? state.palette.primary : state.palette.secondary;

    heroKeyLight.color.copy(colA).lerp(new THREE.Color(0xffffff), 0.45);
    heroKeyLight.intensity = (75 + pulse * 30) * (isChill ? 0.75 : 1.0);
    heroRimLight.color.copy(colB);
    heroRimLight.intensity = (65 + pulse * 38) * mul;
    boothSpot.color.copy(state.palette.accent).lerp(colA, 0.5);
    boothSpot.intensity = 22 + pulse * 18;

    // Beat-1 or Strobe flash
    if (isStrobe) {
      const strobePhase = (t * 4) % 1;
      strobeLight.intensity = strobePhase < 0.22 ? 65 : 0;
    } else {
      strobeLight.intensity = downbeat * (isChill ? 8 : 26);
    }

    // Sweep moving heads in hypnotic mirrored choreography
    movingHeads.forEach((head, i) => {
      const side = i % 2 === 0 ? 1 : -1;
      const swayX = Math.sin(t * 0.5 + i * 0.9) * 0.45;
      const swayZ = Math.cos(t * 0.35 + i * 1.1) * 0.38 * side;
      head.pivot.rotation.set(swayX + 0.18, 0, swayZ);

      const c = i % 2 === 0 ? colA : colB;
      head.lensMat.color.copy(c);
      head.coneMat.color.copy(c);
      head.coneMat.opacity = (0.03 + pulse * 0.04) * mul;
    });

    // Sweep overhead laser fan across the upper airspace
    laserGroup.rotation.x = 0.62 + Math.sin(t * 0.5) * 0.24;
    laserMat.color.copy(clockState.beatInBar % 2 === 0 ? state.palette.primary : state.palette.secondary);
    laserMat.opacity = isChill ? 0.07 : (0.10 + pulse * 0.18) * mul;
    laserBeams.forEach((b, i) => {
      b.mesh.rotation.z = b.baseSpread * (0.85 + Math.sin(t * 0.75 + i * 0.2) * 0.25);
    });

    // Pulse floor uplights
    uplights.forEach((u, i) => {
      const c = i % 2 === 0 ? colB : state.palette.accent;
      u.mat.color.copy(c);
      u.podMat.color.copy(c);
      u.mat.opacity = (0.035 + pulse * 0.045) * mul;
    });
  }

  return {
    root,
    state,
    mountToVenue,
    cycleIntensity,
    update,
  };
}
