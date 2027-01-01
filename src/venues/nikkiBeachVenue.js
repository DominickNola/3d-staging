import * as THREE from 'three';
import { resolveAnchors, STAGE_DIMENSIONS, vecToWorld } from '../stageSpace.js?v=4';

/**
 * Continuous fast-attack beat envelope for head-bobbing beach loungers.
 */
function smoothBeatKick(beatPhase) {
  const p = ((beatPhase % 1) + 1) % 1;
  const attack = 0.10;
  if (p < attack) {
    const u = p / attack;
    return u * u * (3 - 2 * u);
  }
  const d = (p - attack) / (1 - attack);
  return Math.pow(1 - d, 2.4);
}

/**
 * Venue 3: NIKKI BEACH MIAMI (DAYTIME)
 *
 * Iconic South Beach daytime beach club inside the shared soundstage contract:
 * - Behind DJ (-Z): White Miami sand rolling into sparkling turquoise Atlantic Ocean & sun
 *   (so the DJ faces away from the ocean toward the dance floor!)
 * - Center Floor: Beach-level whitewashed wood boardwalk dance floor surrounded by sand
 * - Opposite DJ (+Z, z >= +11.4m): Breezy whitewashed outdoor South Beach club & cabana bar
 * - Around the beach (outside ±0.88 X/Z): Nikki Beach white layout lounge chairs with
 *   stylized head-bobbing bikini models, white linen teepees, sandcastles, swaying palms
 * - Overhead sky: Bright daytime Miami sky dome, glowing sun, drifting 3D fluffy clouds,
 *   and animated flapping seagulls soaring over the beach and ocean
 *
 * Strictly clear of Low Lane (y=0.19..0.31, ±0.85), High Lane (y=0.72..0.84, ±0.85),
 * and Central Swoop Atrium (±0.60) -> 0 CLIPS guaranteed!
 */
export function createNikkiBeachVenue() {
  const root = new THREE.Group();
  root.name = 'Venue_NikkiBeach';

  const anchors = resolveAnchors();
  const { halfWidth: hw, halfDepth: hd } = STAGE_DIMENSIONS;

  // =========================================================================
  // SHARED DAYTIME MATERIALS
  // =========================================================================
  const sandMat = new THREE.MeshStandardMaterial({
    color: 0xeed095,
    roughness: 0.94,
    metalness: 0.0,
  });
  const wetSandMat = new THREE.MeshStandardMaterial({
    color: 0xd1b178,
    roughness: 0.52,
    metalness: 0.06,
  });
  const boardwalkMat = new THREE.MeshStandardMaterial({
    color: 0xb68555,
    roughness: 0.72,
    metalness: 0.04,
  });
  const whiteWoodMat = new THREE.MeshStandardMaterial({
    color: 0xf8f9fb,
    roughness: 0.42,
    metalness: 0.05,
  });
  const linenMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.82,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const bambooMat = new THREE.MeshStandardMaterial({
    color: 0xc89656,
    roughness: 0.72,
    metalness: 0.05,
  });
  const coralMat = new THREE.MeshStandardMaterial({
    color: 0xff4f76,
    roughness: 0.42,
    metalness: 0.05,
  });
  const aquaMat = new THREE.MeshStandardMaterial({
    color: 0x00c8d7,
    roughness: 0.35,
    metalness: 0.1,
  });
  const aquaGlowMat = new THREE.MeshStandardMaterial({
    color: 0x20e6f5,
    emissive: 0x00d8ea,
    emissiveIntensity: 0.95,
    roughness: 0.25,
  });
  const coralGlowMat = new THREE.MeshStandardMaterial({
    color: 0xff6e8a,
    emissive: 0xff4d73,
    emissiveIntensity: 0.85,
    roughness: 0.25,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x232a36,
    roughness: 0.45,
    metalness: 0.65,
  });

  // =========================================================================
  // 1. BRIGHT MIAMI DAYTIME SUNLIGHT & SKY DOME + SUN + FLUFFY CLOUDS
  // =========================================================================
  const hemiLight = new THREE.HemisphereLight(0x88dcff, 0xefd094, 1.45);
  root.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff1c9, 2.4);
  sunLight.position.set(22, 24, -45);
  root.add(sunLight);

  const bounceLight = new THREE.DirectionalLight(0x7ae2ff, 0.7);
  bounceLight.position.set(-18, 14, 24);
  root.add(bounceLight);

  // Vivid tropical Miami daytime sky dome (crisp blue visible right down to the ocean horizon!)
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      zenithColor: { value: new THREE.Color(0x0c63d4) },
      midColor: { value: new THREE.Color(0x36aef8) },
      horizonColor: { value: new THREE.Color(0xaee8ff) },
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
      uniform vec3 zenithColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y;
        vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.14, h));
        col = mix(col, zenithColor, smoothstep(0.14, 0.58, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(125, 24, 16), skyMat);
  skyDome.name = 'NikkiSkyDome';
  skyDome.userData.ignoreClearance = true;
  root.add(skyDome);

  // Glowing Golden Sun framed cleanly over the turquoise ocean behind the DJ booth (-Z)!
  const sunGroup = new THREE.Group();
  sunGroup.position.set(18, 11.5, -86);
  const sunDisc = new THREE.Mesh(
    new THREE.SphereGeometry(4.4, 20, 16),
    new THREE.MeshBasicMaterial({ color: 0xfff8cc, fog: false })
  );
  sunDisc.userData.ignoreClearance = true;
  sunGroup.add(sunDisc);

  const sunHalo = new THREE.Mesh(
    new THREE.SphereGeometry(7.8, 18, 14),
    new THREE.MeshBasicMaterial({
      color: 0xffdf78,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
  );
  sunHalo.userData.ignoreClearance = true;
  sunGroup.add(sunHalo);
  root.add(sunGroup);

  // Fluffy 3D Drifting Clouds positioned low enough to frame gorgeously behind the ocean & club!
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfffbf0,
    emissiveIntensity: 0.45,
    roughness: 0.95,
    fog: false,
  });
  const cloudPuffGeo = new THREE.SphereGeometry(1.0, 10, 8);
  const clouds = [];
  const cloudSpecs = [
    { x: -34, y: 11.5, z: -64, s: 2.8, speed: 0.08 },
    { x:  -8, y: 13.8, z: -72, s: 3.3, speed: 0.06 },
    { x:  34, y: 12.2, z: -66, s: 3.0, speed: 0.07 },
    { x: -46, y: 14.5, z: -20, s: 3.2, speed: 0.05 },
    { x:  46, y: 13.5, z: -18, s: 3.1, speed: 0.06 },
    { x: -24, y: 13.0, z:  54, s: 3.4, speed: 0.07 },
    { x:  24, y: 14.2, z:  58, s: 3.2, speed: 0.06 },
    { x:   2, y: 22.0, z: -38, s: 3.6, speed: 0.05 },
    { x:  -4, y: 20.5, z:  28, s: 3.2, speed: 0.06 },
  ];
  cloudSpecs.forEach((spec, idx) => {
    const cg = new THREE.Group();
    cg.position.set(spec.x, spec.y, spec.z);
    const puffs = [
      [0, 0, 0, 1.35],
      [-1.15, -0.22, 0.2, 1.0],
      [1.2, -0.18, -0.15, 1.05],
      [0.45, 0.42, 0.15, 0.95],
      [-0.55, 0.35, -0.2, 0.85],
    ];
    for (const [px, py, pz, ps] of puffs) {
      const puff = new THREE.Mesh(cloudPuffGeo, cloudMat);
      puff.position.set(px * spec.s, py * spec.s * 0.72, pz * spec.s);
      puff.scale.set(ps * spec.s, ps * spec.s * 0.62, ps * spec.s * 0.82);
      puff.userData.ignoreClearance = true;
      cg.add(puff);
    }
    root.add(cg);
    clouds.push({ group: cg, baseX: spec.x, speed: spec.speed, idx });
  });

  // =========================================================================
  // 2. BEACH SAND, TURQUOISE ATLANTIC OCEAN (-Z BEHIND DJ), & BOARDWALK FLOOR
  // =========================================================================
  const beachPlane = new THREE.Mesh(new THREE.PlaneGeometry(170, 120), sandMat);
  beachPlane.name = 'NikkiBeachSand';
  beachPlane.rotation.x = -Math.PI / 2;
  beachPlane.position.set(0, 0, 35); // spans z = -25m to +95m
  beachPlane.receiveShadow = true;
  beachPlane.userData.ignoreClearance = true;
  root.add(beachPlane);

  const wetStrip = new THREE.Mesh(new THREE.PlaneGeometry(170, 6.5), wetSandMat);
  wetStrip.rotation.x = -Math.PI / 2;
  wetStrip.position.set(0, 0.01, -24.5);
  wetStrip.userData.ignoreClearance = true;
  root.add(wetStrip);

  // Rich Sparkling Turquoise Atlantic Ocean stretching to the horizon (-Z)
  const oceanMat = new THREE.MeshStandardMaterial({
    color: 0x069ec4,
    emissive: 0x045675,
    emissiveIntensity: 0.42,
    roughness: 0.16,
    metalness: 0.32,
  });
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(260, 140), oceanMat);
  ocean.name = 'AtlanticOcean';
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.set(0, -0.04, -94);
  ocean.userData.ignoreClearance = true;
  root.add(ocean);

  // Soft scattered golden sun sparkles on the water (replaces hard rectangle!)
  const sparkles = [];
  const sparkleGeo = new THREE.CircleGeometry(1.1, 10);
  for (let sp = 0; sp < 14; sp++) {
    const spMat = new THREE.MeshBasicMaterial({
      color: 0xfff5c0,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    const spMesh = new THREE.Mesh(sparkleGeo, spMat);
    spMesh.rotation.x = -Math.PI / 2;
    const tFrac = sp / 13;
    spMesh.scale.set(1.2 + tFrac * 3.0, 0.22 + tFrac * 0.3, 1);
    spMesh.position.set(
      8 + tFrac * 10 + Math.sin(sp * 2.3) * 2.5,
      0.03,
      -30 - tFrac * 52
    );
    spMesh.userData.ignoreClearance = true;
    root.add(spMesh);
    sparkles.push({ mat: spMat, phase: sp * 0.85 });
  }

  // Animated rolling white shoreline surf foam bands
  const surfWaves = [];
  for (let w = 0; w < 3; w++) {
    const foamMat = new THREE.MeshBasicMaterial({
      color: 0xf4fdff,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    const foam = new THREE.Mesh(new THREE.PlaneGeometry(165, 1.25 - w * 0.2), foamMat);
    foam.rotation.x = -Math.PI / 2;
    foam.position.set(0, 0.025 + w * 0.003, -25.2 - w * 3.6);
    foam.userData.ignoreClearance = true;
    root.add(foam);
    surfWaves.push({ mesh: foam, mat: foamMat, baseZ: -25.2 - w * 3.6, phase: w * 2.1 });
  }

  // Beach-level Warm Teak Boardwalk Dance Floor surrounded by golden sand
  const floorCenter = vecToWorld(anchors.DANCE_FLOOR.pos);
  const deckPlate = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 5.8, 0.08, 32), boardwalkMat);
  deckPlate.name = 'NikkiDanceDeck';
  deckPlate.position.set(floorCenter.x, 0.02, floorCenter.z);
  deckPlate.userData.ignoreClearance = true;
  root.add(deckPlate);

  const deckBorder = new THREE.Mesh(
    new THREE.RingGeometry(5.25, 5.55, 36),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
  );
  deckBorder.rotation.x = -Math.PI / 2;
  deckBorder.position.set(floorCenter.x, 0.068, floorCenter.z);
  deckBorder.userData.ignoreClearance = true;
  root.add(deckBorder);

  const beachPulseRing = new THREE.Mesh(
    new THREE.RingGeometry(3.3, 3.55, 36),
    new THREE.MeshBasicMaterial({ color: 0x00d8ea, transparent: true, opacity: 0.65, side: THREE.DoubleSide })
  );
  beachPulseRing.rotation.x = -Math.PI / 2;
  beachPulseRing.position.set(floorCenter.x, 0.07, floorCenter.z);
  beachPulseRing.userData.ignoreClearance = true;
  root.add(beachPulseRing);

  const walkway = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.06, 21.0), boardwalkMat);
  walkway.position.set(0, 0.015, 0.8);
  walkway.userData.ignoreClearance = true;
  root.add(walkway);

  // =========================================================================
  // 3. BEACH-LEVEL NIKKI BEACH DJ BOOTH (FACING +Z AWAY FROM OCEAN, y <= 1.43m)
  // =========================================================================
  const boothWorld = vecToWorld(anchors.DJ_BOOTH.pos);
  const boothGroup = new THREE.Group();
  boothGroup.name = 'NikkiDJBooth';
  boothGroup.position.set(boothWorld.x, 0, boothWorld.z);

  const boothPad = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.10, 3.0), boardwalkMat);
  boothPad.position.set(0, 0.05, -0.35);
  boothPad.userData.ignoreClearance = true;
  boothGroup.add(boothPad);

  const boothBody = new THREE.Mesh(new THREE.BoxGeometry(4.5, 1.20, 1.18), whiteWoodMat);
  boothBody.name = 'NikkiDJCounter';
  boothBody.position.set(0, 0.66, 0);
  boothGroup.add(boothBody);

  const boothTop = new THREE.Mesh(new THREE.BoxGeometry(4.75, 0.08, 1.32), bambooMat);
  boothTop.position.set(0, 1.29, 0);
  boothGroup.add(boothTop);

  const boothStripeA = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.14, 0.06), aquaGlowMat);
  boothStripeA.position.set(0, 0.92, 0.61);
  boothGroup.add(boothStripeA);

  const boothStripeB = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.10, 0.06), coralGlowMat);
  boothStripeB.position.set(0, 0.68, 0.61);
  boothGroup.add(boothStripeB);

  for (const dx of [-1.05, 1.05]) {
    const cdj = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.09, 0.52), darkMetalMat);
    cdj.position.set(dx, 1.37, 0);
    boothGroup.add(cdj);

    const platter = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.025, 18), aquaGlowMat);
    platter.position.set(dx, 1.43, 0.02);
    boothGroup.add(platter);
  }
  const mixer = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.09, 0.54), darkMetalMat);
  mixer.position.set(0, 1.37, 0);
  boothGroup.add(mixer);

  root.add(boothGroup);

  // =========================================================================
  // 4. OUTDOOR SOUTH BEACH CLUB & CABANA BAR OPPOSITE THE DJ (+Z >= +11.4m)
  // =========================================================================
  const clubGroup = new THREE.Group();
  clubGroup.name = 'NikkiOutdoorClub';
  clubGroup.position.set(0, 0, 12.6);

  const clubDeck = new THREE.Mesh(new THREE.BoxGeometry(22.0, 0.45, 5.2), boardwalkMat);
  clubDeck.position.set(0, 0.225, 1.0);
  clubDeck.userData.ignoreClearance = true;
  clubGroup.add(clubDeck);

  const clubBackWall = new THREE.Mesh(new THREE.BoxGeometry(20.5, 5.2, 0.8), whiteWoodMat);
  clubBackWall.position.set(0, 2.8, 3.0);
  clubGroup.add(clubBackWall);

  const pillarXs = [-9.0, -4.5, 0.0, 4.5, 9.0];
  for (const px of pillarXs) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.55, 4.8, 0.55), whiteWoodMat);
    pillar.position.set(px, 2.6, -0.85);
    clubGroup.add(pillar);
  }

  const clubRoof = new THREE.Mesh(new THREE.BoxGeometry(21.4, 0.48, 4.8), whiteWoodMat);
  clubRoof.position.set(0, 5.25, 1.1);
  clubGroup.add(clubRoof);

  for (let s = -9; s <= 9; s++) {
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(1.02, 0.65, 0.14),
      Math.abs(s) % 2 === 0 ? coralMat : whiteWoodMat
    );
    stripe.position.set(s * 1.04, 4.85, -1.18);
    stripe.rotation.x = 0.22;
    clubGroup.add(stripe);
  }

  const clubSign = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.26, 0.14), aquaGlowMat);
  clubSign.position.set(0, 5.65, -1.12);
  clubGroup.add(clubSign);

  const clubSignAccent = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.14, 0.14), coralGlowMat);
  clubSignAccent.position.set(0, 5.95, -1.12);
  clubGroup.add(clubSignAccent);

  const barCounter = new THREE.Mesh(new THREE.BoxGeometry(11.0, 1.15, 0.9), whiteWoodMat);
  barCounter.position.set(0, 1.0, 0.6);
  clubGroup.add(barCounter);

  const barTop = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.10, 1.1), bambooMat);
  barTop.position.set(0, 1.60, 0.6);
  clubGroup.add(barTop);

  for (let b = -4; b <= 4; b += 2) {
    const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.78, 10), bambooMat);
    stool.position.set(b * 1.1, 0.84, -0.35);
    clubGroup.add(stool);
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.08, 10), aquaMat);
    seat.position.set(b * 1.1, 1.25, -0.35);
    clubGroup.add(seat);
  }

  root.add(clubGroup);

  // =========================================================================
  // 5. LAYOUT LOUNGE CHAIRS WITH HEAD-BOBBING BIKINI MODELS (y <= 1.25m -> 0 CLIPS!)
  // =========================================================================
  const bikiniPalette = [
    { top: 0xff3b7f, hair: 0x3a2418, skin: 0xdca47e, drink: 0x00e5ff },
    { top: 0x00d9e8, hair: 0xe6c36a, skin: 0xe7b692, drink: 0xff5c7a },
    { top: 0xffc838, hair: 0x221714, skin: 0xb97c56, drink: 0x66ff99 },
    { top: 0xff6e38, hair: 0x6b3a22, skin: 0xdfa884, drink: 0xffcc40 },
    { top: 0x2ce6a6, hair: 0x1c1412, skin: 0xc98c66, drink: 0xff3ec8 },
    { top: 0xd44aff, hair: 0xd8b25c, skin: 0xe4b28e, drink: 0x00f0ff },
  ];

  const loungers = [];

  function buildLoungerWithModel(x, z, faceDirX, style, idx) {
    const g = new THREE.Group();
    g.name = `NikkiLounger_${idx}`;
    g.position.set(x, 0, z);
    g.rotation.y = faceDirX > 0 ? Math.PI * 0.40 : -Math.PI * 0.40;

    const baseFrame = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.22, 2.05), whiteWoodMat);
    baseFrame.position.set(0, 0.22, 0);
    g.add(baseFrame);

    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.12, 1.32), linenMat);
    cushion.position.set(0, 0.37, 0.32);
    g.add(cushion);

    const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.12, 0.84), linenMat);
    backrest.position.set(0, 0.62, -0.58);
    backrest.rotation.x = 0.68;
    g.add(backrest);

    const bikiniMat = new THREE.MeshStandardMaterial({ color: style.top, roughness: 0.45 });
    const towel = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.04, 0.42), bikiniMat);
    towel.position.set(0, 0.44, 0.72);
    g.add(towel);

    const table = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.22, 0.44, 10), whiteWoodMat);
    table.position.set(0.75, 0.22, -0.25);
    g.add(table);

    const glass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.045, 0.16, 8),
      new THREE.MeshStandardMaterial({ color: style.drink, emissive: style.drink, emissiveIntensity: 0.4 })
    );
    glass.position.set(0.75, 0.52, -0.25);
    g.add(glass);

    // Stylized reclined bikini model head-bobbing to the beat
    const skinMat = new THREE.MeshStandardMaterial({ color: style.skin, roughness: 0.58 });
    const hairMat = new THREE.MeshStandardMaterial({ color: style.hair, roughness: 0.72 });
    const shadesMat = new THREE.MeshStandardMaterial({ color: 0x101420, roughness: 0.12, metalness: 0.85 });

    const modelGroup = new THREE.Group();
    modelGroup.position.set(0, 0.43, 0.05);
    g.add(modelGroup);

    const legsPivot = new THREE.Group();
    legsPivot.position.set(0, 0.04, 0.08);
    modelGroup.add(legsPivot);
    for (const ls of [-1, 1]) {
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.058, 0.42, 10), skinMat);
      thigh.rotation.x = Math.PI / 2 - 0.16;
      thigh.position.set(ls * 0.10, 0.06, 0.22);
      legsPivot.add(thigh);

      const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.042, 0.42, 10), skinMat);
      calf.rotation.x = Math.PI / 2 + 0.12;
      calf.position.set(ls * 0.10, 0.06, 0.60);
      legsPivot.add(calf);
    }

    const hips = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.145, 0.18, 12), bikiniMat);
    hips.rotation.x = Math.PI / 2;
    hips.scale.set(1.15, 1.0, 0.72);
    hips.position.set(0, 0.07, 0.0);
    modelGroup.add(hips);

    const torsoGroup = new THREE.Group();
    torsoGroup.position.set(0, 0.08, -0.08);
    torsoGroup.rotation.x = -0.82;
    modelGroup.add(torsoGroup);

    const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.12, 0.28, 10), skinMat);
    waist.position.y = 0.14;
    waist.scale.set(1.1, 1.0, 0.72);
    torsoGroup.add(waist);

    const bikiniTop = new THREE.Mesh(new THREE.CylinderGeometry(0.128, 0.118, 0.15, 12), bikiniMat);
    bikiniTop.position.y = 0.31;
    bikiniTop.scale.set(1.16, 1.0, 0.78);
    torsoGroup.add(bikiniTop);

    for (const as of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.032, 0.40, 8), skinMat);
      arm.position.set(as * 0.18, 0.22, 0.06);
      arm.rotation.z = as * 0.24;
      arm.rotation.x = 0.45;
      torsoGroup.add(arm);
    }

    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.41, 0.02);
    torsoGroup.add(headPivot);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.052, 0.11, 8), skinMat);
    neck.position.y = 0.04;
    headPivot.add(neck);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 12), skinMat);
    head.position.y = 0.16;
    head.scale.set(0.94, 1.04, 0.96);
    headPivot.add(head);

    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.122, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
      hairMat
    );
    hairCap.position.set(0, 0.17, -0.01);
    hairCap.rotation.x = -0.25;
    headPivot.add(hairCap);

    const hairBun = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), hairMat);
    hairBun.position.set(0, 0.27, -0.07);
    headPivot.add(hairBun);

    const sunnies = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.05, 0.04), whiteWoodMat);
    sunnies.position.set(0, 0.17, 0.105);
    headPivot.add(sunnies);

    const lenses = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.036, 0.044), shadesMat);
    lenses.position.set(0, 0.17, 0.107);
    headPivot.add(lenses);

    root.add(g);
    loungers.push({ headPivot, legsPivot, phase: idx * 0.5 });
  }

  // Place 6 loungers flanking the boardwalk dance floor (all <= 1.25m tall -> safely below Low Lane yMin=1.9m!)
  const loungerSpots = [
    [-8.4, -3.8,  1],
    [-9.2,  1.2,  1],
    [-8.6,  6.0,  1],
    [ 8.4, -3.8, -1],
    [ 9.2,  1.2, -1],
    [ 8.6,  6.0, -1],
  ];
  loungerSpots.forEach(([lx, lz, dir], i) => {
    buildLoungerWithModel(lx, lz, dir, bikiniPalette[i % bikiniPalette.length], i);
  });

  // =========================================================================
  // 6. ICONIC NIKKI BEACH WHITE-LINEN TEEPEES (OUTSIDE ±1 BOX)
  // =========================================================================
  function buildNikkiTeepee(x, z, rotY = 0) {
    const tGroup = new THREE.Group();
    tGroup.position.set(x, 0, z);
    tGroup.rotation.y = rotY;

    const cone = new THREE.Mesh(new THREE.ConeGeometry(2.3, 4.6, 7, 1, true), linenMat);
    cone.position.y = 2.3;
    cone.userData.ignoreClearance = true;
    tGroup.add(cone);

    for (let p = 0; p < 4; p++) {
      const a = (p / 4) * Math.PI * 2;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.055, 5.4, 6), bambooMat);
      pole.position.set(Math.cos(a) * 0.15, 2.7, Math.sin(a) * 0.15);
      pole.rotation.z = Math.cos(a) * 0.22;
      pole.rotation.x = Math.sin(a) * 0.22;
      pole.userData.ignoreClearance = true;
      tGroup.add(pole);
    }

    const daybed = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.35, 2.0), linenMat);
    daybed.position.y = 0.18;
    daybed.userData.ignoreClearance = true;
    tGroup.add(daybed);

    root.add(tGroup);
  }

  buildNikkiTeepee(-14.8, -4.5, 0.3);
  buildNikkiTeepee(-15.2,  4.8, -0.2);
  buildNikkiTeepee( 14.8, -4.5, -0.3);
  buildNikkiTeepee( 15.2,  4.8, 0.2);

  // =========================================================================
  // 7. SANDCASTLES WITH FLAGS (LOW HEIGHT <= 0.85m, ZERO CLIP!)
  // =========================================================================
  function buildSandcastle(x, z, scale = 1.0, flagMat = coralMat) {
    const sc = new THREE.Group();
    sc.name = 'BeachSandcastle';
    sc.position.set(x, 0, z);
    sc.scale.setScalar(scale);

    const castleSandMat = new THREE.MeshStandardMaterial({ color: 0xdfb97a, roughness: 0.96 });

    const keep = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.48, 0.75), castleSandMat);
    keep.position.y = 0.24;
    sc.add(keep);

    for (const sx of [-0.36, 0.36]) {
      for (const sz of [-0.36, 0.36]) {
        const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.62, 8), castleSandMat);
        turret.position.set(sx, 0.31, sz);
        sc.add(turret);

        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.22, 8), castleSandMat);
        cap.position.set(sx, 0.72, sz);
        sc.add(cap);
      }
    }

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.48, 6), whiteWoodMat);
    pole.position.set(0, 0.68, 0);
    sc.add(pole);

    const flag = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.13, 0.015), flagMat);
    flag.position.set(0.12, 0.84, 0);
    sc.add(flag);

    root.add(sc);
  }

  buildSandcastle(-6.4, -4.6, 1.05, coralMat);
  buildSandcastle( 6.6, -4.0, 0.95, aquaMat);
  buildSandcastle(-7.0,  5.2, 1.15, aquaMat);
  buildSandcastle( 6.8,  5.6, 0.95, coralMat);

  // =========================================================================
  // 8. LUSH SWAYING MIAMI PALM TREES (VARIED HEIGHTS SO FRONDS FRAME CLEANLY!)
  // =========================================================================
  const palms = [];
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7c5738, roughness: 0.92 });
  const frondMat = new THREE.MeshStandardMaterial({
    color: 0x26a84c,
    roughness: 0.60,
    side: THREE.DoubleSide,
  });
  const coconutMat = new THREE.MeshStandardMaterial({ color: 0x5c3a1e, roughness: 0.85 });

  // Varied coastal palm heights (4.8m..7.8m) so lush green fronds & coconuts appear right in low shots!
  const palmSpots = [
    [-11.8, -13.2,  0.24, 5.4],
    [ 11.8, -13.2, -0.24, 5.8],
    [ -6.8, -16.8,  0.18, 5.0],
    [  7.4, -17.2, -0.20, 5.6],
    [-13.8,  -8.0,  0.26, 6.4],
    [ 13.8,  -8.0, -0.26, 6.2],
    [-13.4,   2.8,  0.22, 6.8],
    [ 13.4,   2.8, -0.22, 6.5],
    [-13.2,  10.4,  0.16, 7.2],
    [ 13.2,  10.4, -0.16, 7.0],
  ];

  palmSpots.forEach(([px, pz, lean, height], idx) => {
    const palm = new THREE.Group();
    palm.name = `NikkiPalm_${idx}`;
    palm.position.set(px, 0, pz);

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.30, height, 8), trunkMat);
    trunk.position.y = height * 0.5;
    trunk.rotation.z = lean * 0.24;
    trunk.userData.ignoreClearance = true;
    palm.add(trunk);

    const crown = new THREE.Group();
    crown.position.set(-lean * 0.75, height - 0.1, 0);

    for (let c = 0; c < 3; c++) {
      const ca = (c / 3) * Math.PI * 2;
      const nut = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), coconutMat);
      nut.position.set(Math.cos(ca) * 0.22, -0.20, Math.sin(ca) * 0.22);
      nut.userData.ignoreClearance = true;
      crown.add(nut);
    }

    // 8 lush drooping palm fronds
    for (let f = 0; f < 8; f++) {
      const a = (f / 8) * Math.PI * 2;
      const frondPivot = new THREE.Group();
      frondPivot.rotation.y = a;

      const frond = new THREE.Mesh(new THREE.ConeGeometry(0.60, 3.6, 4), frondMat);
      frond.scale.set(0.28, 1.0, 1.0);
      frond.rotation.z = Math.PI * 0.66;
      frond.position.set(1.45, -0.45, 0);
      frond.userData.ignoreClearance = true;
      frondPivot.add(frond);
      crown.add(frondPivot);
    }

    palm.add(crown);
    root.add(palm);
    palms.push({ crown, idx });
  });

  // =========================================================================
  // 9. ANIMATED FLAPPING SEAGULLS & SEABIRDS SOARING OVER OCEAN & BEACH
  // =========================================================================
  const birds = [];
  const birdWhiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, fog: false });
  const birdTipMat = new THREE.MeshStandardMaterial({ color: 0x333c4c, roughness: 0.6, fog: false });
  const beakMat = new THREE.MeshStandardMaterial({ color: 0xff9f1c, roughness: 0.4, fog: false });

  for (let b = 0; b < 9; b++) {
    const bird = new THREE.Group();
    bird.name = `Seagull_${b}`;

    const body = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.76, 6), birdWhiteMat);
    body.rotation.x = Math.PI / 2;
    body.userData.ignoreClearance = true;
    bird.add(body);

    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.18, 5), beakMat);
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0, 0.44);
    beak.userData.ignoreClearance = true;
    bird.add(beak);

    const makeWing = (side) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.08, 0.02, 0.04);

      const inner = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.035, 0.28), birdWhiteMat);
      inner.position.x = side * 0.33;
      inner.userData.ignoreClearance = true;
      pivot.add(inner);

      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.028, 0.18), birdTipMat);
      tip.position.set(side * 0.80, -0.02, -0.03);
      tip.rotation.y = -side * 0.22;
      tip.userData.ignoreClearance = true;
      pivot.add(tip);

      return pivot;
    };

    const leftWing = makeWing(-1);
    const rightWing = makeWing(1);
    bird.add(leftWing, rightWing);

    const scale = 0.95 + (b % 3) * 0.22;
    bird.scale.setScalar(scale);
    root.add(bird);

    // Lower coastal birds (b < 5) glide right across the ocean horizon (y = 4.6..8.2m, z = -22..-38m)
    // so you clearly see them flapping past the sun & palms in CROWD & BOOTH shots!
    const isOceanGlider = b < 5;
    birds.push({
      group: bird,
      leftWing,
      rightWing,
      radiusX: isOceanGlider ? (12 + b * 3.5) : (14 + (b - 5) * 4.5),
      radiusZ: isOceanGlider ? (6 + (b % 3) * 3.0) : (12 + (b - 5) * 3.5),
      centerZ: isOceanGlider ? -28 : -4,
      baseY: isOceanGlider ? (4.8 + b * 0.85) : (11.2 + (b - 5) * 1.8),
      speed: (0.14 + (b % 3) * 0.04) * (b % 2 === 0 ? 1 : -1),
      phase: b * 1.05,
    });
  }

  return {
    id: 'NIKKI_BEACH',
    label: 'Nikki Beach Miami',
    shortLabel: 'NIKKI',
    tagline: 'Daytime South Beach Club & Oceanfront',
    anchors,
    root,
    environment: {
      isDaytime: true,
      background: new THREE.Color(0x36aef8),
      fog: new THREE.FogExp2(0xb8ebff, 0.0018),
      bloomStrength: 0.16,
      exposure: 1.03,
    },
    palette: {
      primary: 0x00d8ea,
      secondary: 0xff5c7a,
      accent: 0xffc838,
    },
    update(clockState) {
      const t = clockState.totalBeats;
      const kick = smoothBeatKick(clockState.beatPhase);

      // 1. Gently drift fluffy clouds across the Miami sky
      for (const c of clouds) {
        const drift = ((c.baseX + t * c.speed * 1.4 + 65) % 130) - 65;
        c.group.position.x = drift;
      }

      // 2. Roll shoreline surf foam & shimmer ocean sparkles
      for (const w of surfWaves) {
        const wave = Math.sin(t * 0.28 + w.phase);
        w.mesh.position.z = w.baseZ + wave * 1.25;
        w.mat.opacity = 0.36 + (0.5 + 0.5 * wave) * 0.44;
      }
      for (const sp of sparkles) {
        sp.mat.opacity = 0.18 + (0.5 + 0.5 * Math.sin(t * 1.3 + sp.phase)) * 0.42;
      }

      // 3. Sway palm tree crowns in the ocean breeze
      for (const p of palms) {
        p.crown.rotation.z = Math.sin(t * 0.32 + p.idx * 1.1) * 0.075;
        p.crown.rotation.x = Math.cos(t * 0.24 + p.idx * 0.7) * 0.05;
      }

      // 4. Animate head-bobbing bikini models on layout lounge chairs!
      for (const l of loungers) {
        const mPhase = (clockState.totalBeats + l.phase) % 1;
        const mKick = smoothBeatKick(mPhase);
        l.headPivot.rotation.x = 0.58 + mKick * 0.24;
        l.headPivot.rotation.y = Math.sin(t * Math.PI * 0.5 + l.phase) * 0.22;
        l.headPivot.rotation.z = Math.cos(t * Math.PI * 0.5 + l.phase) * 0.08;
        l.legsPivot.rotation.x = mKick * 0.055;
      }

      // 5. Soar & flap seagulls in wide coastal loops overhead
      for (const b of birds) {
        const angle = t * b.speed + b.phase;
        const nx = Math.cos(angle) * b.radiusX;
        const nz = b.centerZ + Math.sin(angle) * b.radiusZ;
        const ny = b.baseY + Math.sin(angle * 2.0 + b.phase) * 0.9;
        b.group.position.set(nx, ny, nz);

        const dx = -Math.sin(angle) * b.radiusX * b.speed;
        const dz = Math.cos(angle) * b.radiusZ * b.speed;
        b.group.rotation.y = Math.atan2(dx, dz);
        b.group.rotation.z = -Math.sign(b.speed) * 0.16;

        const flapCycle = (t * 0.55 + b.phase) % 1;
        const flapAmp = flapCycle < 0.55 ? Math.sin(flapCycle * Math.PI * 8) * 0.52 : 0.06;
        b.leftWing.rotation.z = -flapAmp;
        b.rightWing.rotation.z = flapAmp;
      }

      // Subtle pulse on beach deck aqua ring
      beachPulseRing.material.opacity = 0.42 + kick * 0.34;
    },
  };
}
