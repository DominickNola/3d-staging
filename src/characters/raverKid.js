import * as THREE from 'three';
import { vecToWorld } from '../stageSpace.js?v=4';

/**
 * Continuous fast-attack, snappy-decay beat envelope [0..1].
 * Rises smoothly over the first 9% of each beat (~43ms at 124 BPM) instead of
 * teleporting 0 -> 1 in a single frame, eliminating jerky 1-frame head snaps!
 */
function smoothBeatKick(beatPhase) {
  const p = ((beatPhase % 1) + 1) % 1;
  const attack = 0.09;
  if (p < attack) {
    const u = p / attack;
    return u * u * (3 - 2 * u);
  }
  const d = (p - attack) / (1 - attack);
  return Math.pow(1 - d, 2.5);
}

/**
 * Colorway presets for our 3D Raver Kid cast.
 * Hero defaults to the signature Miami Night Out JNCO indigo + cyan + gold palette.
 */
export const RAVER_STYLES = {
  HERO_JNCO: {
    name: 'JNCO Classic',
    denim: 0x2c4a86,
    denimDark: 0x1b305c,
    stitch: 0x00e4ff,
    accent: 0xffcc40,
    shirt: 0x161d2e,
    shirtStripe: 0x00e4ff,
    shirtAlt: 0xff2ec7,
    capCrown: 0x111828,
    capBrim: 0x00d9ff,
    capPatch: 0xffcc40,
    skin: 0xd9a784,
    shoe: 0xecf0f8,
    shoeTrim: 0x00d2f5,
    flareScale: 1.08,
  },
  KIKWEAR_PINK: {
    name: 'Kikwear Neon',
    denim: 0x242a3a,
    denimDark: 0x141822,
    stitch: 0xff37a5,
    accent: 0x3ef5b9,
    shirt: 0x1e162c,
    shirtStripe: 0xff37a5,
    shirtAlt: 0x3ef5b9,
    capCrown: 0x221430,
    capBrim: 0xff37a5,
    capPatch: 0x3ef5b9,
    skin: 0xc9926e,
    shoe: 0x1c202c,
    shoeTrim: 0xff37a5,
    flareScale: 1.12,
  },
  ACID_LIME: {
    name: 'Acid Rave',
    denim: 0x22364a,
    denimDark: 0x142230,
    stitch: 0xa6ff00,
    accent: 0x00e4ff,
    shirt: 0x142022,
    shirtStripe: 0xa6ff00,
    shirtAlt: 0xffcc40,
    capCrown: 0x162418,
    capBrim: 0xa6ff00,
    capPatch: 0x00e4ff,
    skin: 0xe2b494,
    shoe: 0xecf0f8,
    shoeTrim: 0xa6ff00,
    flareScale: 1.04,
  },
};

/**
 * Create an articulated 3D Raver Kid wearing wide-leg JNCO jeans,
 * chunky 90s skate sneakers, oversized raver tee, glowing kandi bracelets,
 * wraparound shades, and a fitted baseball cap.
 */
export function createRaverKid(style = RAVER_STYLES.HERO_JNCO, options = {}) {
  const { phaseOffset = 0, scale = 1.0, capBackwards = false } = options;

  const root = new THREE.Group();
  root.name = `RaverKid_${style.name.replace(/\s+/g, '')}`;
  root.scale.setScalar(scale);

  // Materials
  const denimMat = new THREE.MeshStandardMaterial({
    color: style.denim,
    roughness: 0.78,
    metalness: 0.08,
  });
  const denimDarkMat = new THREE.MeshStandardMaterial({
    color: style.denimDark,
    roughness: 0.82,
    metalness: 0.08,
  });
  const stitchMat = new THREE.MeshStandardMaterial({
    color: style.stitch,
    emissive: style.stitch,
    emissiveIntensity: 1.45,
    roughness: 0.25,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: style.accent,
    emissive: style.accent,
    emissiveIntensity: 1.1,
    roughness: 0.3,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: style.shirt,
    roughness: 0.7,
    metalness: 0.05,
  });
  const shirtStripeMat = new THREE.MeshStandardMaterial({
    color: style.shirtStripe,
    emissive: style.shirtStripe,
    emissiveIntensity: 1.35,
    roughness: 0.25,
  });
  const shirtAltMat = new THREE.MeshStandardMaterial({
    color: style.shirtAlt,
    emissive: style.shirtAlt,
    emissiveIntensity: 1.35,
    roughness: 0.25,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: style.skin,
    roughness: 0.62,
    metalness: 0.02,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: style.shoe,
    roughness: 0.45,
    metalness: 0.05,
  });
  const shoeTrimMat = new THREE.MeshStandardMaterial({
    color: style.shoeTrim,
    emissive: style.shoeTrim,
    emissiveIntensity: 0.9,
    roughness: 0.3,
  });
  const midsoleMat = new THREE.MeshStandardMaterial({
    color: 0xf6f8ff,
    roughness: 0.4,
  });
  const capCrownMat = new THREE.MeshStandardMaterial({
    color: style.capCrown,
    roughness: 0.55,
    metalness: 0.1,
  });
  const capBrimMat = new THREE.MeshStandardMaterial({
    color: style.capBrim,
    emissive: style.capBrim,
    emissiveIntensity: 0.45,
    roughness: 0.35,
  });
  const shadesMat = new THREE.MeshStandardMaterial({
    color: 0x060a14,
    emissive: style.stitch,
    emissiveIntensity: 0.55,
    roughness: 0.12,
    metalness: 0.9,
  });

  // Subtle glowing ground contact halo under the dancer
  const floorHalo = new THREE.Mesh(
    new THREE.RingGeometry(0.46, 0.56, 32),
    new THREE.MeshBasicMaterial({
      color: style.stitch,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
    })
  );
  floorHalo.rotation.x = -Math.PI / 2;
  floorHalo.position.y = 0.018;
  root.add(floorHalo);

  // =========================================================================
  // PELVIS / HIPS (y ≈ 0.90m — master bounce & groove root)
  // =========================================================================
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 0.90, 0);
  root.add(pelvis);

  // Baggy drop-seat JNCO waistband & crotch block
  const waistMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.25, 0.24, 14),
    denimMat
  );
  waistMesh.position.y = -0.02;
  waistMesh.scale.set(1.12, 1.0, 0.86);
  pelvis.add(waistMesh);

  // Raver belt & glowing gold buckle
  const belt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.228, 0.228, 0.055, 16),
    new THREE.MeshStandardMaterial({ color: 0x0e1018, roughness: 0.4, metalness: 0.5 })
  );
  belt.position.y = 0.08;
  belt.scale.set(1.13, 1.0, 0.88);
  pelvis.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.04), accentMat);
  buckle.position.set(0, 0.08, 0.205);
  pelvis.add(buckle);

  // Hanging 90s wallet chain loop on right hip
  const chain = new THREE.Mesh(
    new THREE.TorusGeometry(0.11, 0.011, 6, 14, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0xdce6f5, roughness: 0.2, metalness: 0.95 })
  );
  chain.position.set(0.24, -0.02, 0.04);
  chain.rotation.y = Math.PI * 0.45;
  chain.rotation.z = Math.PI;
  pelvis.add(chain);

  // =========================================================================
  // WIDE-LEG JNCO LEGS + CHUNKY SKATE SNEAKERS
  // =========================================================================
  function buildJncoLeg(side) {
    // side: -1 = left, +1 = right
    const hipJoint = new THREE.Group();
    hipJoint.position.set(side * 0.145, -0.06, 0);
    pelvis.add(hipJoint);

    const flare = style.flareScale;

    // Upper thigh (baggy tapered denim cylinder)
    const thighLen = 0.40;
    const thigh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.135 * flare, 0.185 * flare, thighLen, 14),
      denimMat
    );
    thigh.position.y = -thighLen * 0.5;
    thigh.scale.set(1.0, 1.0, 0.92);
    hipJoint.add(thigh);

    // Neon outseam piping along thigh
    const thighPiping = new THREE.Mesh(
      new THREE.BoxGeometry(0.022, thighLen * 0.96, 0.026),
      stitchMat
    );
    thighPiping.position.set(side * 0.155 * flare, -thighLen * 0.5, 0);
    thighPiping.rotation.z = side * 0.12;
    hipJoint.add(thighPiping);

    // Oversized JNCO side cargo / patch pocket on outer thigh
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.19, 0.16), denimDarkMat);
    pocket.position.set(side * 0.165 * flare, -0.22, 0.02);
    pocket.rotation.z = side * 0.12;
    hipJoint.add(pocket);

    const pocketFlap = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.04, 0.165), accentMat);
    pocketFlap.position.set(side * 0.168 * flare, -0.13, 0.02);
    hipJoint.add(pocketFlap);

    // Knee joint -> HUGE flared JNCO bell-bottom lower leg!
    const kneeJoint = new THREE.Group();
    kneeJoint.position.set(0, -thighLen, 0);
    hipJoint.add(kneeJoint);

    const shinLen = 0.42;
    const bellLeg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.182 * flare, 0.275 * flare, shinLen, 16, 1, false),
      denimMat
    );
    bellLeg.position.y = -shinLen * 0.5;
    bellLeg.scale.set(1.02, 1.0, 0.95);
    kneeJoint.add(bellLeg);

    // Subtle dark inner hollow shadow at bottom of giant cuff
    const cuffInside = new THREE.Mesh(
      new THREE.CircleGeometry(0.26 * flare, 16),
      denimDarkMat
    );
    cuffInside.rotation.x = Math.PI / 2;
    cuffInside.position.y = -shinLen + 0.005;
    kneeJoint.add(cuffInside);

    // Signature glowing neon outseam strip on flared lower leg
    const shinPiping = new THREE.Mesh(
      new THREE.BoxGeometry(0.024, shinLen * 0.98, 0.028),
      stitchMat
    );
    shinPiping.position.set(side * 0.228 * flare, -shinLen * 0.5, 0);
    shinPiping.rotation.z = side * 0.21;
    kneeJoint.add(shinPiping);

    // Glowing JNCO hem cuff ring around the giant bell opening
    const hemRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.272 * flare, 0.015, 8, 22),
      stitchMat
    );
    hemRing.rotation.x = Math.PI / 2;
    hemRing.position.y = -shinLen + 0.022;
    kneeJoint.add(hemRing);

    // Chunky 90s skate/raver sneaker tucked underneath the JNCO cuff
    const footJoint = new THREE.Group();
    footJoint.position.set(0, -shinLen + 0.02, 0.07);
    kneeJoint.add(footJoint);

    const shoeUpper = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.095, 0.30), shoeMat);
    shoeUpper.position.set(0, 0.01, 0.05);
    footJoint.add(shoeUpper);

    const shoeToe = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 8), shoeMat);
    shoeToe.scale.set(0.96, 0.56, 1.05);
    shoeToe.position.set(0, 0.005, 0.19);
    footJoint.add(shoeToe);

    // Thick white rubber skate midsole
    const midsole = new THREE.Mesh(new THREE.BoxGeometry(0.182, 0.042, 0.34), midsoleMat);
    midsole.position.set(0, -0.036, 0.06);
    footJoint.add(midsole);

    // Neon side skate stripe on sneaker
    const skateStripe = new THREE.Mesh(new THREE.BoxGeometry(0.186, 0.024, 0.18), shoeTrimMat);
    skateStripe.position.set(0, 0.005, 0.06);
    footJoint.add(skateStripe);

    return { hipJoint, kneeJoint, footJoint };
  }

  const leftLeg = buildJncoLeg(-1);
  const rightLeg = buildJncoLeg(1);

  // =========================================================================
  // OVERSIZED 90s RAVER TEE / TORSO
  // =========================================================================
  const torso = new THREE.Group();
  torso.position.set(0, 0.10, 0);
  pelvis.add(torso);

  // Boxy baggy streetwear tee body
  const shirtBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.245, 0.27, 0.52, 14),
    shirtMat
  );
  shirtBody.position.y = 0.24;
  shirtBody.scale.set(1.16, 1.0, 0.78);
  torso.add(shirtBody);

  // Bold Miami neon chest stripe (front & back so it pops from 360°!)
  const chestBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.258, 0.262, 0.085, 14),
    shirtStripeMat
  );
  chestBand.position.y = 0.32;
  chestBand.scale.set(1.17, 1.0, 0.80);
  torso.add(chestBand);

  const chestBandLower = new THREE.Mesh(
    new THREE.CylinderGeometry(0.262, 0.268, 0.035, 14),
    shirtAltMat
  );
  chestBandLower.position.y = 0.245;
  chestBandLower.scale.set(1.17, 1.0, 0.80);
  torso.add(chestBandLower);

  // Glowing geometric diamond emblem on chest AND back of tee
  const frontEmblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), accentMat);
  frontEmblem.scale.set(1.0, 1.2, 0.25);
  frontEmblem.position.set(0, 0.32, 0.21);
  torso.add(frontEmblem);

  const backEmblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 0), shirtAltMat);
  backEmblem.scale.set(1.15, 1.25, 0.25);
  backEmblem.position.set(0, 0.30, -0.21);
  torso.add(backEmblem);

  // Collar rib
  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.115, 0.024, 8, 16),
    shirtStripeMat
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.50;
  torso.add(collar);

  // =========================================================================
  // ARTICULATED ARMS + BAGGY SLEEVES + STACKED GLOWING KANDI BRACELETS
  // =========================================================================
  const kandiColors = [0x00e5ff, 0xff2ec7, 0xa6ff00, 0xffcc40];

  function buildArm(side) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.31, 0.44, 0);
    torso.add(shoulder);

    // Baggy raver tee short sleeve
    const sleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.095, 0.125, 0.22, 12),
      shirtMat
    );
    sleeve.position.y = -0.09;
    shoulder.add(sleeve);

    const sleeveTrim = new THREE.Mesh(
      new THREE.TorusGeometry(0.12, 0.014, 8, 16),
      shirtStripeMat
    );
    sleeveTrim.rotation.x = Math.PI / 2;
    sleeveTrim.position.y = -0.19;
    shoulder.add(sleeveTrim);

    // Upper bare arm inside sleeve
    const upperArm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056, 0.052, 0.26, 10),
      skinMat
    );
    upperArm.position.y = -0.15;
    shoulder.add(upperArm);

    // Elbow joint + forearm + stacked kandi bracelets + hand
    const elbow = new THREE.Group();
    elbow.position.set(0, -0.27, 0);
    shoulder.add(elbow);

    const forearm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.050, 0.044, 0.25, 10),
      skinMat
    );
    forearm.position.y = -0.125;
    elbow.add(forearm);

    // 4 stacked glowing neon Kandi bracelets around each wrist!
    for (let k = 0; k < 4; k++) {
      const kColor = kandiColors[(k + (side > 0 ? 0 : 2)) % kandiColors.length];
      const kandi = new THREE.Mesh(
        new THREE.TorusGeometry(0.054, 0.012, 7, 14),
        new THREE.MeshStandardMaterial({
          color: kColor,
          emissive: kColor,
          emissiveIntensity: 1.5,
          roughness: 0.2,
        })
      );
      kandi.rotation.x = Math.PI / 2;
      kandi.position.y = -0.15 - k * 0.025;
      elbow.add(kandi);
    }

    // Stylized hand/fist
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), skinMat);
    hand.scale.set(0.85, 1.1, 0.95);
    hand.position.y = -0.27;
    elbow.add(hand);

    return { shoulder, elbow };
  }

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // =========================================================================
  // HEAD + 90s WRAPAROUND SHADES + ICONIC FITTED BASEBALL CAP
  // =========================================================================
  // Seated directly inside the shirt collar (shirt top = 0.50m) so nodding
  // or tilting never exposes a floating gap between neck and collar!
  const headJoint = new THREE.Group();
  headJoint.position.set(0, 0.49, 0);
  torso.add(headJoint);

  // Rounded neck base tucked cleanly inside the collar ring
  const neckBase = new THREE.Mesh(new THREE.SphereGeometry(0.082, 12, 10), skinMat);
  neckBase.position.y = 0.0;
  headJoint.add(neckBase);

  // Deep-seated neck cylinder extending from inside the torso up into the skull
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.080, 0.16, 12), skinMat);
  neck.position.y = 0.065;
  headJoint.add(neck);

  // Stylized head sphere
  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 14), skinMat);
  headMesh.position.y = 0.20;
  headMesh.scale.set(0.95, 1.06, 1.0);
  headJoint.add(headMesh);

  // Subtle ears
  for (const eside of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), skinMat);
    ear.position.set(eside * 0.138, 0.19, -0.01);
    ear.scale.set(0.5, 1.0, 0.8);
    headJoint.add(ear);
  }

  // Sleek 90s wraparound rave shades
  const shadesVisor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.148, 0.148, 0.055, 16, 1, true, -Math.PI * 0.34, Math.PI * 0.68),
    shadesMat
  );
  shadesVisor.position.set(0, 0.21, 0.018);
  headJoint.add(shadesVisor);

  // Glowing top brow rim of shades
  const shadesRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.149, 0.008, 6, 16, Math.PI * 0.68),
    stitchMat
  );
  shadesRim.rotation.x = Math.PI / 2;
  shadesRim.rotation.z = Math.PI * 0.16;
  shadesRim.position.set(0, 0.237, 0.018);
  headJoint.add(shadesRim);

  // --- ICONIC BASEBALL CAP ---
  const capGroup = new THREE.Group();
  capGroup.position.set(0, 0.24, 0);
  // Slight jaunty tilt!
  capGroup.rotation.x = -0.09;
  capGroup.rotation.z = 0.04;
  if (capBackwards) {
    capGroup.rotation.y = Math.PI;
  }
  headJoint.add(capGroup);

  // Cap crown dome
  const crown = new THREE.Mesh(
    new THREE.SphereGeometry(0.156, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    capCrownMat
  );
  crown.scale.set(0.98, 0.98, 1.04);
  capGroup.add(crown);

  // Contrast sweatband trim ring around base of cap
  const capBand = new THREE.Mesh(
    new THREE.TorusGeometry(0.152, 0.011, 8, 22),
    capBrimMat
  );
  capBand.rotation.x = Math.PI / 2;
  capBand.position.y = -0.01;
  capBand.scale.set(0.98, 1.04, 1.0);
  capGroup.add(capBand);

  // Classic curved baseball cap visor/brim!
  // Built from a gently arched curved cylinder-cap slice extending forward (+Z)
  const brimShape = new THREE.Shape();
  brimShape.moveTo(-0.145, 0.0);
  brimShape.quadraticCurveTo(-0.14, 0.19, 0.0, 0.22);
  brimShape.quadraticCurveTo(0.14, 0.19, 0.145, 0.0);
  brimShape.quadraticCurveTo(0.0, 0.045, -0.145, 0.0);

  const brimGeo = new THREE.ExtrudeGeometry(brimShape, {
    depth: 0.016,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 2,
    curveSegments: 14,
  });
  // Lay brim flat pointing toward +Z and give it a subtle authentic curved arch across X
  brimGeo.rotateX(Math.PI / 2);
  const posAttr = brimGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    const archDrop = -(vx * vx) * 1.45;
    const tipLift = vz * 0.06;
    posAttr.setY(i, posAttr.getY(i) + archDrop + tipLift);
  }
  brimGeo.computeVertexNormals();

  const brimMesh = new THREE.Mesh(brimGeo, capBrimMat);
  brimMesh.position.set(0, 0.005, 0.105);
  capGroup.add(brimMesh);

  // Glowing front cap patch emblem
  const capPatch = new THREE.Mesh(
    new THREE.BoxGeometry(0.075, 0.052, 0.018),
    new THREE.MeshStandardMaterial({
      color: style.capPatch,
      emissive: style.capPatch,
      emissiveIntensity: 1.5,
      roughness: 0.25,
    })
  );
  capPatch.position.set(0, 0.055, 0.155);
  capPatch.rotation.x = -0.25;
  capGroup.add(capPatch);

  // Top squatchee button
  const topButton = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), capBrimMat);
  topButton.position.set(0, 0.155, 0);
  capGroup.add(topButton);

  // =========================================================================
  // BEAT-SYNCED 3D RAVE CHOREOGRAPHY (4-Move Phrase Cycle with Smooth Blending)
  // =========================================================================
  const curPose = {
    initialized: false,
    pelvisX: 0, pelvisY: 0.90, pelvisRotY: 0, pelvisRotZ: 0,
    torsoRotX: 0, torsoRotY: 0, torsoRotZ: 0,
    headRotX: 0, headRotY: 0, headRotZ: 0,
    lHipX: 0, rHipX: 0, lKneeX: 0.28, rKneeX: 0.28, lHipZ: -0.09, rHipZ: 0.09,
    lShX: -0.45, lShZ: -0.28, lElX: -1.15,
    rShX: -0.45, rShZ: 0.28, rElX: -1.15,
  };

  function update(clockState) {
    const t = clockState.totalBeats + phaseOffset;
    const beatPhase = (t % 1 + 1) % 1;
    // Continuous fast-attack envelope (no 1-frame teleport pop on Beat 1/2/3/4!)
    const kick = smoothBeatKick(beatPhase);
    const moveIdx = Math.floor(clockState.totalBars / 4) % 4; // Changes groove every 4 bars

    const halfWave = Math.sin(t * Math.PI);        // 2-beat cycle
    const fullWave = Math.sin(t * Math.PI * 0.5);  // 4-beat cycle
    const doubleWave = Math.sin(t * Math.PI * 2);  // 1-beat cycle

    // Master knee-bounce vertical drop on every kick
    const bounce = Math.abs(Math.sin(t * Math.PI)) * 0.095 + kick * 0.032;
    let pelvisX = fullWave * 0.10;
    const pelvisY = 0.90 - bounce;
    const pelvisRotY = halfWave * 0.22;
    const pelvisRotZ = -fullWave * 0.07;

    // Smooth head bob (baseball cap brim grooves naturally on every beat!)
    const headRotX = 0.05 + kick * 0.21;
    const headRotY = -halfWave * 0.22;
    const headRotZ = fullWave * 0.08;

    // Torso counter-groove
    const torsoRotX = 0.05 + bounce * 0.48;
    const torsoRotY = -halfWave * 0.18;
    const torsoRotZ = fullWave * 0.10;

    // Default leg groove (modulated per move)
    let lHipX = -0.14 - bounce * 1.4;
    let rHipX = -0.14 - bounce * 1.4;
    let lKneeX = 0.28 + bounce * 2.6;
    let rKneeX = 0.28 + bounce * 2.6;
    let lHipZ = -0.09;
    let rHipZ = 0.09;

    // Arm joints
    let lShX = -0.45, lShZ = -0.28, lElX = -1.15;
    let rShX = -0.45, rShZ = 0.28, rElX = -1.15;

    if (moveIdx === 0) {
      // MOVE 0: Classic House Bounce & Alternating Fist Pumps
      const alt = Math.sin(t * Math.PI);
      lHipX = -0.18 - Math.max(0, alt) * 0.22 - bounce;
      rHipX = -0.18 - Math.max(0, -alt) * 0.22 - bounce;
      lKneeX = 0.32 + Math.max(0, alt) * 0.38 + bounce * 2.0;
      rKneeX = 0.32 + Math.max(0, -alt) * 0.38 + bounce * 2.0;

      lShX = -0.95 - alt * 0.55;
      lShZ = -0.35 - Math.abs(alt) * 0.18;
      lElX = -1.25 + alt * 0.35;

      rShX = -0.95 + alt * 0.55;
      rShZ = 0.35 + Math.abs(alt) * 0.18;
      rElX = -1.25 - alt * 0.35;
    } else if (moveIdx === 1) {
      // MOVE 1: 90s Rave Shuffle Step (flares those JNCOs out!)
      const step = Math.sin(t * Math.PI);
      lHipX = -0.42 * Math.max(0, step) + 0.18 * Math.max(0, -step);
      rHipX = -0.42 * Math.max(0, -step) + 0.18 * Math.max(0, step);
      lKneeX = 0.65 * Math.max(0, step) + 0.18;
      rKneeX = 0.65 * Math.max(0, -step) + 0.18;
      lHipZ = -0.14 - Math.abs(step) * 0.08;
      rHipZ = 0.14 + Math.abs(step) * 0.08;

      // Flowing liquid rave arms
      lShX = -0.65 + Math.sin(t * Math.PI) * 0.55;
      lShZ = -0.55 + Math.cos(t * Math.PI * 0.5) * 0.35;
      lElX = -1.05 - Math.sin(t * Math.PI + 0.8) * 0.45;

      rShX = -0.65 - Math.sin(t * Math.PI) * 0.55;
      rShZ = 0.55 - Math.cos(t * Math.PI * 0.5) * 0.35;
      rElX = -1.05 + Math.sin(t * Math.PI + 0.8) * 0.45;
    } else if (moveIdx === 2) {
      // MOVE 2: Hands-Up Drop Hype (kandi bracelets flying high!)
      const pump = 0.5 + 0.5 * doubleWave;
      lHipX = -0.22 - bounce * 1.6;
      rHipX = -0.22 - bounce * 1.6;
      lKneeX = 0.44 + bounce * 3.0;
      rKneeX = 0.44 + bounce * 3.0;
      lHipZ = -0.15;
      rHipZ = 0.15;

      lShX = -2.45 - pump * 0.38;
      lShZ = -0.35 - halfWave * 0.18;
      lElX = -0.45 - (1 - pump) * 0.45;

      rShX = -2.45 - pump * 0.38;
      rShZ = 0.35 - halfWave * 0.18;
      rElX = -0.45 - (1 - pump) * 0.45;
    } else {
      // MOVE 3: Cool Miami Two-Step Groove (one hand high, one hand low chill)
      pelvisX = fullWave * 0.22;
      lHipZ = -0.14 - Math.max(0, fullWave) * 0.12;
      rHipZ = 0.14 + Math.max(0, -fullWave) * 0.12;

      lShX = -0.35 + halfWave * 0.25;
      lShZ = -0.28;
      lElX = -0.95;

      rShX = -1.75 - kick * 0.30;
      rShZ = 0.32 + fullWave * 0.25;
      rElX = -0.72 + kick * 0.22;
    }

    // Smooth blend factor so 4-bar move switches glide seamlessly with zero limb pops
    const blend = curPose.initialized ? 0.24 : 1.0;
    curPose.initialized = true;

    const sm = (key, target) => {
      curPose[key] += (target - curPose[key]) * blend;
      return curPose[key];
    };

    pelvis.position.set(sm('pelvisX', pelvisX), sm('pelvisY', pelvisY), 0);
    pelvis.rotation.set(0, sm('pelvisRotY', pelvisRotY), sm('pelvisRotZ', pelvisRotZ));

    torso.rotation.set(sm('torsoRotX', torsoRotX), sm('torsoRotY', torsoRotY), sm('torsoRotZ', torsoRotZ));
    headJoint.rotation.set(sm('headRotX', headRotX), sm('headRotY', headRotY), sm('headRotZ', headRotZ));

    const fLHipX = sm('lHipX', lHipX);
    const fRHipX = sm('rHipX', rHipX);
    const fLKneeX = sm('lKneeX', lKneeX);
    const fRKneeX = sm('rKneeX', rKneeX);
    leftLeg.hipJoint.rotation.set(fLHipX, 0, sm('lHipZ', lHipZ));
    rightLeg.hipJoint.rotation.set(fRHipX, 0, sm('rHipZ', rHipZ));
    leftLeg.kneeJoint.rotation.x = fLKneeX;
    rightLeg.kneeJoint.rotation.x = fRKneeX;

    // Keep sneakers mostly level with floor
    leftLeg.footJoint.rotation.x = -(fLHipX + fLKneeX) * 0.55;
    rightLeg.footJoint.rotation.x = -(fRHipX + fRKneeX) * 0.55;

    leftArm.shoulder.rotation.set(sm('lShX', lShX), 0, sm('lShZ', lShZ));
    leftArm.elbow.rotation.x = sm('lElX', lElX);
    rightArm.shoulder.rotation.set(sm('rShX', rShX), 0, sm('rShZ', rShZ));
    rightArm.elbow.rotation.x = sm('rElX', rElX);

    // Pulse ground halo & neon piping slightly on kick
    floorHalo.material.opacity = 0.22 + kick * 0.36;
    stitchMat.emissiveIntensity = 1.15 + kick * 0.85;
  }

  return {
    root,
    update,
  };
}

/**
 * Create a stylized 3D DJ standing behind the DJ_BOOTH anchor with glowing headphones
 * so BOOTH_PUSH and PERIMETER_ORBIT always have a live performer behind the decks.
 */
export function createBoothDJ() {
  const root = new THREE.Group();
  root.name = 'BoothDJ';

  const hoodieMat = new THREE.MeshStandardMaterial({ color: 0x121622, roughness: 0.72 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd8a682, roughness: 0.6 });
  const neonMat = new THREE.MeshStandardMaterial({
    color: 0x00f0ff,
    emissive: 0x00f0ff,
    emissiveIntensity: 1.6,
    roughness: 0.2,
  });

  const body = new THREE.Group();
  body.position.y = 0.95;
  root.add(body);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.58, 12), hoodieMat);
  torso.position.y = 0.26;
  torso.scale.set(1.15, 1.0, 0.75);
  body.add(torso);

  // Seated cleanly at torso top (y = 0.54) with an overlapping neck cylinder
  const head = new THREE.Group();
  head.position.set(0, 0.54, 0);
  body.add(head);

  const djNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.078, 0.14, 10), skinMat);
  djNeck.position.y = 0.05;
  head.add(djNeck);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 12), skinMat);
  skull.position.y = 0.18;
  head.add(skull);

  // Glowing DJ Headphones!
  const headband = new THREE.Mesh(
    new THREE.TorusGeometry(0.155, 0.018, 8, 18, Math.PI),
    neonMat
  );
  headband.position.y = 0.19;
  head.add(headband);

  for (const s of [-1, 1]) {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.036, 12), neonMat);
    cup.rotation.z = Math.PI / 2;
    cup.position.set(s * 0.155, 0.18, 0);
    head.add(cup);
  }

  // Arms reaching forward toward CDJs/mixer
  const leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.52, 8), hoodieMat);
  leftArm.position.set(-0.26, 0.36, 0.18);
  leftArm.rotation.x = Math.PI * 0.34;
  body.add(leftArm);

  const rightArm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.52, 8), hoodieMat);
  rightArm.position.set(0.26, 0.36, 0.18);
  rightArm.rotation.x = Math.PI * 0.34;
  body.add(rightArm);

  let smoothRightArmX = Math.PI * 0.34;

  function update(clockState) {
    const t = clockState.totalBeats;
    const kick = smoothBeatKick(clockState.beatPhase);
    body.position.y = 0.94 - kick * 0.055;
    head.rotation.x = 0.10 + kick * 0.22;
    head.rotation.y = Math.sin(t * Math.PI * 0.5) * 0.25;
    // Alternating DJ hand working EQ knobs / fist pump on drops (smoothly blended)
    const targetRightArmX = (clockState.totalBars % 4 === 3)
      ? -Math.PI * 0.72 - kick * 0.22
      : Math.PI * 0.34 + Math.sin(t * Math.PI) * 0.08;
    smoothRightArmX += (targetRightArmX - smoothRightArmX) * 0.2;
    rightArm.rotation.x = smoothRightArmX;
    leftArm.rotation.x = Math.PI * 0.34 - Math.sin(t * Math.PI) * 0.08;
  }

  return { root, update };
}

/**
 * Cast Manager — places the JNCO Raver Kid (solo or 3-kid crew) + Booth DJ
 * purely using the active venue's normalized DANCE_FLOOR & DJ_BOOTH anchors.
 */
export function createStageCast() {
  const root = new THREE.Group();
  root.name = 'StageCast';

  const state = {
    crewMode: 'SOLO', // 'SOLO' (1 Hero JNCO Raver Kid) | 'CREW' (3 Raver Kids)
  };

  // Hero Raver Kid (classic JNCOs + forward baseball cap)
  const hero = createRaverKid(RAVER_STYLES.HERO_JNCO, {
    phaseOffset: 0,
    scale: 1.05,
    capBackwards: false,
  });

  // Optional backup raver crew (Kikwear Pink + Acid Lime with backwards cap!)
  const leftBuddy = createRaverKid(RAVER_STYLES.KIKWEAR_PINK, {
    phaseOffset: 0.5,
    scale: 0.98,
    capBackwards: true,
  });
  const rightBuddy = createRaverKid(RAVER_STYLES.ACID_LIME, {
    phaseOffset: 1.0,
    scale: 1.0,
    capBackwards: false,
  });

  const dj = createBoothDJ();

  root.add(hero.root, leftBuddy.root, rightBuddy.root, dj.root);

  function applyCrewVisibility() {
    const showCrew = state.crewMode === 'CREW';
    leftBuddy.root.visible = showCrew;
    rightBuddy.root.visible = showCrew;
  }
  applyCrewVisibility();

  /**
   * Reposition cast cleanly onto the active venue's normalized anchors.
   */
  function mountToVenue(anchors) {
    const slots = anchors.DANCE_FLOOR.slots;
    const dancers = [hero, leftBuddy, rightBuddy];

    dancers.forEach((dancer, i) => {
      const slot = slots[i] || slots[0];
      vecToWorld(slot.pos, dancer.root.position);
      // Face slightly toward front camera/crowd so the baseball cap, shades, and JNCOs read cleanly!
      dancer.root.rotation.y = i === 0 ? 0.12 : (i === 1 ? 0.35 : -0.35);
    });

    // Place DJ right behind the DJ_BOOTH deck facing +Z toward the dance floor
    const boothWorld = vecToWorld(anchors.DJ_BOOTH.pos);
    dj.root.position.set(boothWorld.x, 0, boothWorld.z - 0.85);
    dj.root.rotation.y = 0;
  }

  function toggleCrewMode() {
    state.crewMode = state.crewMode === 'SOLO' ? 'CREW' : 'SOLO';
    applyCrewVisibility();
    return state.crewMode;
  }

  function update(clockState) {
    hero.update(clockState);
    if (leftBuddy.root.visible) leftBuddy.update(clockState);
    if (rightBuddy.root.visible) rightBuddy.update(clockState);
    dj.update(clockState);
  }

  return {
    root,
    state,
    mountToVenue,
    toggleCrewMode,
    update,
  };
}
