import * as THREE from 'three';
import { resolveAnchors, STAGE_DIMENSIONS, vecToWorld } from '../stageSpace.js?v=4';

/**
 * Venue 2: OPEN-AIR MIAMI TERRACE
 *
 * Rooftop Miami skyline nightclub:
 * - Sleek slate/teak rooftop deck + neon dance floor medallion
 * - Glass perimeter railings strictly at ±0.92 X/Z (clear of ±0.85 lanes)
 * - Open twilight sky dome above y = 0.85, with slim corner truss masts outside ±0.93
 * - Distant silhouetted Miami skyline towers + swaying palm trees OUTSIDE the ±1 stage box
 * - White-and-neon acrylic DJ booth <= y = 0.14 (clear below y = 0.19 low lane)
 */
export function createTerraceVenue() {
  const root = new THREE.Group();
  root.name = 'Venue_Terrace';

  const anchors = resolveAnchors();
  const { halfWidth: hw, height: h, halfDepth: hd } = STAGE_DIMENSIONS;

  // Materials
  const deckMat = new THREE.MeshStandardMaterial({
    color: 0x1b1c2c,
    roughness: 0.38,
    metalness: 0.30,
  });
  const trimStoneMat = new THREE.MeshStandardMaterial({
    color: 0x2c2b3e,
    roughness: 0.65,
    metalness: 0.15,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x7de8ff,
    transparent: true,
    opacity: 0.22,
    roughness: 0.08,
    metalness: 0.1,
    side: THREE.DoubleSide,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xc8d8ee,
    roughness: 0.2,
    metalness: 0.9,
  });
  const aquaEmissive = new THREE.MeshStandardMaterial({
    color: 0x00f5d4,
    emissive: 0x00f5d4,
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });
  const magentaEmissive = new THREE.MeshStandardMaterial({
    color: 0xff3ec8,
    emissive: 0xff3ec8,
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });
  const sunsetGoldEmissive = new THREE.MeshStandardMaterial({
    color: 0xffb74d,
    emissive: 0xff9e3d,
    emissiveIntensity: 1.6,
    roughness: 0.25,
  });

  // 1. Rooftop Deck Slab (y <= 0, ignored by clearance)
  const deck = new THREE.Mesh(new THREE.BoxGeometry(hw * 2.02, 0.5, hd * 2.02), deckMat);
  deck.name = 'TerraceDeck';
  deck.position.set(0, -0.25, 0);
  deck.receiveShadow = true;
  deck.userData.ignoreClearance = true;
  root.add(deck);

  // Subtle geometric deck tile inlay lines + glowing Miami dance floor medallion
  const deckGrid = new THREE.GridHelper(hw * 1.88, 12, 0x3b2c5a, 0x26213d);
  deckGrid.position.y = 0.008;
  deckGrid.userData.ignoreClearance = true;
  root.add(deckGrid);

  const floorCenter = vecToWorld(anchors.DANCE_FLOOR.pos);
  const outerRing = new THREE.Mesh(
    new THREE.RingGeometry(4.5, 4.72, 48),
    new THREE.MeshBasicMaterial({ color: 0xff3ec8, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
  );
  outerRing.rotation.x = -Math.PI / 2;
  outerRing.position.set(floorCenter.x, 0.015, floorCenter.z);
  outerRing.userData.ignoreClearance = true;
  root.add(outerRing);

  const innerRing = new THREE.Mesh(
    new THREE.RingGeometry(2.6, 2.74, 48),
    new THREE.MeshBasicMaterial({ color: 0x00f5d4, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
  );
  innerRing.rotation.x = -Math.PI / 2;
  innerRing.position.set(floorCenter.x, 0.016, floorCenter.z);
  innerRing.userData.ignoreClearance = true;
  root.add(innerRing);

  // 2. Perimeter Glass Railings & Low Curb (strictly at ±11.2m -> ±0.933, height 1.18m -> y = 0.118)
  const railPos = 11.25;
  const railHeight = 1.18;
  const railSides = [
    { name: 'TerraceRail_N', size: [railPos * 2, railHeight, 0.08], pos: [0, railHeight / 2, -railPos] },
    { name: 'TerraceRail_S', size: [railPos * 2, railHeight, 0.08], pos: [0, railHeight / 2,  railPos] },
    { name: 'TerraceRail_W', size: [0.08, railHeight, railPos * 2], pos: [-railPos, railHeight / 2, 0] },
    { name: 'TerraceRail_E', size: [0.08, railHeight, railPos * 2], pos: [ railPos, railHeight / 2, 0] },
  ];
  for (const r of railSides) {
    const glass = new THREE.Mesh(new THREE.BoxGeometry(...r.size), glassMat);
    glass.name = r.name;
    glass.position.set(...r.pos);
    root.add(glass);

    // Sleek neon handrail strip along the top edge
    const barSize = [
      r.size[0] > 1 ? r.size[0] : 0.11,
      0.07,
      r.size[2] > 1 ? r.size[2] : 0.11,
    ];
    const bar = new THREE.Mesh(new THREE.BoxGeometry(...barSize), aquaEmissive);
    bar.name = `${r.name}_Cap`;
    bar.position.set(r.pos[0], railHeight + 0.03, r.pos[2]);
    root.add(bar);
  }

  // 3. Slim Open-Air Corner Truss Towers + Minimal Overhead Perimeter Ring (outside ±0.93, ring above y = 0.91)
  const cornerPos = 11.35;
  const towerCorners = [
    [-cornerPos, -cornerPos],
    [ cornerPos, -cornerPos],
    [-cornerPos,  cornerPos],
    [ cornerPos,  cornerPos],
  ];
  const archStrips = [];
  towerCorners.forEach(([cx, cz], i) => {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 9.4, 8), chromeMat);
    mast.name = `TerraceMast_${i}`;
    mast.position.set(cx, 4.7, cz);
    root.add(mast);

    const glowBandMat = (i % 2 === 0 ? magentaEmissive : aquaEmissive).clone();
    const glowBand = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.25, 10), glowBandMat);
    glowBand.name = `TerraceMastGlow_${i}`;
    glowBand.position.set(cx, 5.2, cz);
    root.add(glowBand);
    archStrips.push(glowBandMat);
  });

  // High open-air lighting perimeter truss (at y = 9.35m -> ny = 0.935, sky completely open inside!)
  const ringY = 9.35;
  const perimeterBeams = [
    { size: [cornerPos * 2, 0.26, 0.26], pos: [0, ringY, -cornerPos] },
    { size: [cornerPos * 2, 0.26, 0.26], pos: [0, ringY,  cornerPos] },
    { size: [0.26, 0.26, cornerPos * 2], pos: [-cornerPos, ringY, 0] },
    { size: [0.26, 0.26, cornerPos * 2], pos: [ cornerPos, ringY, 0] },
    // Slim back truss bar for rear moving heads (at z = -8.6m, y = 9.35m -> well above y=0.84)
    { size: [18.5, 0.24, 0.24], pos: [0, ringY, -8.5] },
  ];
  perimeterBeams.forEach((b, i) => {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(...b.size), chromeMat);
    beam.name = `TerraceSkyTruss_${i}`;
    beam.position.set(...b.pos);
    root.add(beam);
  });

  // 4. Miami White-Acrylic & Neon DJ Booth at DJ_BOOTH anchor (top <= 1.42m -> ny = 0.142)
  const boothWorld = vecToWorld(anchors.DJ_BOOTH.pos);
  const boothGroup = new THREE.Group();
  boothGroup.name = 'TerraceDJBooth';
  boothGroup.position.set(boothWorld.x, 0, boothWorld.z);

  const boothBody = new THREE.Mesh(
    new THREE.BoxGeometry(4.5, 1.24, 1.22),
    new THREE.MeshStandardMaterial({ color: 0xe8eef8, roughness: 0.28, metalness: 0.15 })
  );
  boothBody.name = 'TerraceDJDesk';
  boothBody.position.set(0, 0.62, 0);
  boothGroup.add(boothBody);

  // Illuminated vertical Miami deco ribs on front of booth
  const boothRibMats = [];
  for (let i = -5; i <= 5; i++) {
    const m = (i % 2 === 0 ? aquaEmissive : magentaEmissive).clone();
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.96, 0.06), m);
    rib.name = `TerraceBoothRib_${i}`;
    rib.position.set(i * 0.38, 0.62, 0.63);
    boothGroup.add(rib);
    boothRibMats.push(m);
  }

  // Dual CDJ decks + mixer
  for (const dx of [-1.05, 1.05]) {
    const cdj = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.10, 0.52), trimStoneMat);
    cdj.name = `TerraceCDJ_${dx > 0 ? 'R' : 'L'}`;
    cdj.position.set(dx, 1.29, 0);
    boothGroup.add(cdj);

    const platter = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.03, 18), magentaEmissive);
    platter.name = `TerracePlatter_${dx > 0 ? 'R' : 'L'}`;
    platter.position.set(dx, 1.36, 0.02);
    boothGroup.add(platter);
  }
  const mixer = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.10, 0.54), trimStoneMat);
  mixer.name = 'TerraceMixer';
  mixer.position.set(0, 1.29, 0);
  boothGroup.add(mixer);
  root.add(boothGroup);

  // 5. Twilight Miami Sky Dome (backdrop outside stage box, ignoreClearance = true)
  const skyGeo = new THREE.SphereGeometry(85, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x090b24) },
      midColor: { value: new THREE.Color(0x281349) },
      horizonColor: { value: new THREE.Color(0xd94b78) },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y;
        vec3 col = mix(horizonColor, midColor, smoothstep(-0.05, 0.22, h));
        col = mix(col, topColor, smoothstep(0.18, 0.68, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  skyDome.name = 'TerraceSkyDome';
  skyDome.userData.ignoreClearance = true;
  root.add(skyDome);

  // Starfield points high in the night sky
  const starCount = 260;
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.42;
    const r = 74;
    starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPositions[i * 3 + 1] = r * Math.cos(phi) + 4;
    starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const stars = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({ color: 0xffeef8, size: 0.45, transparent: true, opacity: 0.8 })
  );
  stars.userData.ignoreClearance = true;
  root.add(stars);

  // 6. Silhouetted Miami Skyline Towers OUTSIDE the ±1 stage box (radius 26m..46m)
  const skylineGroup = new THREE.Group();
  skylineGroup.name = 'MiamiSkyline';
  const towerMat = new THREE.MeshStandardMaterial({
    color: 0x100c22,
    roughness: 0.7,
    metalness: 0.2,
  });
  const towerCount = 26;
  for (let i = 0; i < towerCount; i++) {
    const angle = (i / towerCount) * Math.PI * 2 + 0.12;
    const dist = 30 + (i % 3) * 7;
    const bw = 3.2 + (i % 4) * 1.4;
    const bh = 12 + ((i * 7) % 19);
    const tower = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bw * 0.9), towerMat);
    tower.position.set(Math.cos(angle) * dist, bh / 2 - 6, Math.sin(angle) * dist);
    tower.rotation.y = -angle;
    tower.userData.ignoreClearance = true;
    skylineGroup.add(tower);

    // Neon rooftop crown line on every other skyline tower
    if (i % 2 === 0) {
      const crown = new THREE.Mesh(
        new THREE.BoxGeometry(bw * 1.02, 0.35, bw * 0.92),
        i % 4 === 0 ? aquaEmissive : sunsetGoldEmissive
      );
      crown.position.set(tower.position.x, bh - 6.1, tower.position.z);
      crown.rotation.y = -angle;
      crown.userData.ignoreClearance = true;
      skylineGroup.add(crown);
    }
  }
  root.add(skylineGroup);

  // 7. Swaying Stylized Palm Trees just outside the terrace edge (dist ~14.5m -> outside ±1 box!)
  const palms = [];
  const palmSpots = [
    [-13.8, -12.5,  0.35],
    [ 13.8, -12.5, -0.35],
    [-14.2,   2.5,  0.15],
    [ 14.2,   2.5, -0.15],
    [-13.5,  13.2, -0.40],
    [ 13.5,  13.2,  0.40],
  ];
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x261a2e, roughness: 0.9 });
  const frondMat = new THREE.MeshStandardMaterial({
    color: 0x164a4a,
    emissive: 0x062a30,
    emissiveIntensity: 0.7,
    roughness: 0.65,
    side: THREE.DoubleSide,
  });

  palmSpots.forEach(([px, pz, lean], idx) => {
    const palm = new THREE.Group();
    palm.position.set(px, -1.2, pz);

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.34, 8.6, 7), trunkMat);
    trunk.position.y = 4.3;
    trunk.rotation.z = lean * 0.25;
    trunk.userData.ignoreClearance = true;
    palm.add(trunk);

    const crown = new THREE.Group();
    crown.position.set(-lean * 1.1, 8.5, 0);
    for (let f = 0; f < 7; f++) {
      const a = (f / 7) * Math.PI * 2;
      const frond = new THREE.Mesh(new THREE.ConeGeometry(0.55, 3.8, 4), frondMat);
      frond.scale.set(0.35, 1, 1);
      frond.rotation.z = Math.PI * 0.58;
      frond.rotation.y = a;
      frond.position.set(Math.cos(a) * 1.4, -0.25, Math.sin(a) * 1.4);
      frond.userData.ignoreClearance = true;
      crown.add(frond);
    }
    palm.add(crown);
    root.add(palm);
    palms.push({ crown, idx });
  });

  // Warm Miami twilight ambient hemisphere light
  const ambient = new THREE.HemisphereLight(0x7c5cff, 0x2a1438, 1.25);
  root.add(ambient);

  return {
    id: 'TERRACE',
    label: 'Open-Air Terrace',
    shortLabel: 'TERRACE',
    tagline: 'Miami Rooftop Skyline Deck',
    anchors,
    root,
    environment: {
      background: new THREE.Color(0x130b28),
      fog: new THREE.FogExp2(0x160d2d, 0.011),
    },
    palette: {
      primary: 0x00f5d4,
      secondary: 0xff3ec8,
      accent: 0xffb74d,
    },
    update(clockState) {
      const t = clockState.totalBeats;
      const pulse = clockState.beatPulse;

      // Gently sway palm crowns in the rooftop breeze + subtle beat bounce
      palms.forEach(({ crown, idx }) => {
        crown.rotation.z = Math.sin(t * 0.35 + idx * 1.3) * 0.07;
        crown.rotation.x = Math.cos(t * 0.28 + idx) * 0.05;
      });

      // Ripple neon booth ribs on the beat
      boothRibMats.forEach((m, i) => {
        const wave = 0.5 + 0.5 * Math.sin(t * 1.5 - i * 0.6);
        m.emissiveIntensity = 1.0 + wave * 1.1 + pulse * 1.2;
      });

      archStrips.forEach((m) => {
        m.emissiveIntensity = 1.2 + pulse * 1.6;
      });

      outerRing.material.opacity = 0.35 + pulse * 0.38;
      innerRing.material.opacity = 0.28 + pulse * 0.34;
    },
  };
}
