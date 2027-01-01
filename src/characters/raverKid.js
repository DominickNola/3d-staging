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

let cachedSoftShadowTex = null;
function getSoftShadowTexture() {
  if (cachedSoftShadowTex) return cachedSoftShadowTex;
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0.0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.5, 'rgba(0, 0, 0, 0.32)');
  grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  cachedSoftShadowTex = new THREE.CanvasTexture(canvas);
  return cachedSoftShadowTex;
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

  // Soft natural ground contact shadow under the dancer (no video-game selection ring!)
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.25, 1.25),
    new THREE.MeshBasicMaterial({
      map: getSoftShadowTexture(),
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.022;
  root.add(contactShadow);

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
  // BEAT-SYNCED 3D RAVE CHOREOGRAPHY — LOOSE FULL-BODY GROOVE + RAVER HOP!
  // 4-Move Phrase Cycle:
  //   0: 90s Raver Hop / Melbourne Running Man (real airborne pop + big knee drive!)
  //   1: JNCO T-Step Side Glide (big lateral travel + hip/foot pivot + liquid arms)
  //   2: Deep Bass Bounce & Sky Wave (squishy crouch-to-pop + shoulder rolls + high arms)
  //   3: Miami Two-Step Swagger + Bar-4 360° Spin Flourish
  // =========================================================================
  const curPose = {
    initialized: false,
    pelvisX: 0, pelvisY: 0.90, pelvisZ: 0,
    pelvisRotX: 0, pelvisRotY: 0, pelvisRotZ: 0,
    torsoRotX: 0, torsoRotY: 0, torsoRotZ: 0,
    headRotX: 0, headRotY: 0, headRotZ: 0,
    lHipX: 0, rHipX: 0, lHipY: 0, rHipY: 0, lHipZ: -0.09, rHipZ: 0.09,
    lKneeX: 0.28, rKneeX: 0.28,
    lFootX: 0, rFootX: 0,
    lShYPos: 0.44, rShYPos: 0.44,
    lShX: -0.45, lShY: 0, lShZ: -0.28, lElX: -1.15,
    rShX: -0.45, rShY: 0, rShZ: 0.28, rElX: -1.15,
  };

  function update(clockState) {
    const t = clockState.totalBeats + phaseOffset;
    const beatPhase = (t % 1 + 1) % 1;
    const kick = smoothBeatKick(beatPhase);
    // Delayed secondary kick (0.14 beats behind) gives torso & head realistic human whip/lag!
    const lagKick = smoothBeatKick((t - 0.14) % 1);
    const moveIdx = Math.floor(clockState.totalBars / 4) % 4;
    const barInMove = clockState.totalBars % 4;

    const halfWave = Math.sin(t * Math.PI);              // 2-beat alternating cycle
    const halfCos = Math.cos(t * Math.PI);
    const fullWave = Math.sin(t * Math.PI * 0.5);        // 4-beat phrase sway
    const fullCos = Math.cos(t * Math.PI * 0.5);
    const doubleWave = Math.sin(t * Math.PI * 2);        // 1-beat pulse
    const lagHalfWave = Math.sin((t - 0.15) * Math.PI);  // delayed follow-through

    // Airborne hop curve: pops upward cleanly on the "and" upbeat (beatPhase ≈ 0.5),
    // lands deep into the knees on the kick (beatPhase ≈ 0.0)
    const hopArc = Math.pow(Math.max(0, Math.sin(beatPhase * Math.PI)), 1.6);

    // Base target pose variables
    let pelvisX = fullWave * 0.24;
    let pelvisY = 0.87 - kick * 0.09 + hopArc * 0.06;
    let pelvisZ = halfCos * 0.08;
    let pelvisRotX = 0.04;
    let pelvisRotY = halfWave * 0.34;
    let pelvisRotZ = -fullWave * 0.11;

    // Loose counter-rotating torso (twists opposite hips for authentic groove!)
    let torsoRotX = 0.08 + kick * 0.16;
    let torsoRotY = -lagHalfWave * 0.34;
    let torsoRotZ = fullWave * 0.18;

    // Head with juicy delayed swagger bob & chill tilt
    let headRotX = 0.04 + lagKick * 0.28;
    let headRotY = -lagHalfWave * 0.28;
    let headRotZ = fullWave * 0.16;

    // Articulated legs (big stride + hip yaw + ankle flex!)
    let lHipX = -0.25, rHipX = -0.25;
    let lHipY = -0.10, rHipY = 0.10;
    let lHipZ = -0.12, rHipZ = 0.12;
    let lKneeX = 0.45, rKneeX = 0.45;
    let lFootX = -0.10, rFootX = -0.10;

    // Expressive shoulders (asymmetric shrug bounce + 3-axis loose arms!)
    let lShYPos = 0.44 + halfWave * 0.032 - kick * 0.015;
    let rShYPos = 0.44 - halfWave * 0.032 - kick * 0.015;
    let lShX = -0.65, lShY = 0.15, lShZ = -0.38, lElX = -1.10;
    let rShX = -0.65, rShY = -0.15, rShZ = 0.38, rElX = -1.10;

    if (moveIdx === 0) {
      // =====================================================================
      // MOVE 0: 90s RAVER HOP / MELBOURNE RUNNING MAN!
      // True airborne hop on every upbeat + massive knee drive & back-slide!
      // =====================================================================
      const leftForward = halfWave; // +1 on even beats (L forward), -1 on odd beats (R forward)
      const stride = Math.sin(t * Math.PI);
      const liftPhase = Math.max(0, Math.sin(beatPhase * Math.PI)); // peaks mid-hop!

      // Real vertical hop: crouch down to 0.77m on kick landing, spring UP to 1.03m mid-hop!
      pelvisY = 0.83 - kick * 0.07 + Math.pow(liftPhase, 1.35) * 0.19;
      pelvisX = fullWave * 0.26;
      pelvisZ = Math.cos(t * Math.PI * 2) * 0.11;
      pelvisRotX = 0.09 + kick * 0.08;
      pelvisRotY = stride * 0.42;
      pelvisRotZ = -stride * 0.12;

      // Forward-leaning aggressive raver torso counter-twisting against the stride
      torsoRotX = 0.16 + kick * 0.14 - liftPhase * 0.08;
      torsoRotY = -stride * 0.48;
      torsoRotZ = stride * 0.16;

      headRotX = -0.04 + lagKick * 0.30;
      headRotY = stride * 0.18;
      headRotZ = -stride * 0.14;

      // Huge Running Man leg split: front knee drives HIGH, back leg kicks straight back!
      const lFront = Math.max(0, leftForward);
      const rFront = Math.max(0, -leftForward);
      lHipX = -0.92 * lFront + 0.56 * rFront - liftPhase * 0.25;
      rHipX = -0.92 * rFront + 0.56 * lFront - liftPhase * 0.25;
      lKneeX = 1.25 * lFront + 0.32 * rFront + liftPhase * 0.45;
      rKneeX = 1.25 * rFront + 0.32 * lFront + liftPhase * 0.45;
      lHipY = -0.18 - lFront * 0.16;
      rHipY = 0.18 + rFront * 0.16;
      lHipZ = -0.16 - liftPhase * 0.08;
      rHipZ = 0.16 + liftPhase * 0.08;
      // Heel-toe flash on the chunky skate sneakers
      lFootX = lFront * 0.35 - rFront * 0.42;
      rFootX = rFront * 0.35 - lFront * 0.42;

      // Big opposite-arm runner pump with loose wrist/elbow whip!
      lShX = -0.45 - rFront * 1.15 + lFront * 0.55;
      lShY = 0.28 + rFront * 0.35;
      lShZ = -0.42 - liftPhase * 0.22;
      lElX = -1.45 + lFront * 0.55;

      rShX = -0.45 - lFront * 1.15 + rFront * 0.55;
      rShY = -0.28 - lFront * 0.35;
      rShZ = 0.42 + liftPhase * 0.22;
      rElX = -1.45 + rFront * 0.55;
    } else if (moveIdx === 1) {
      // =====================================================================
      // MOVE 1: JNCO T-STEP SIDE GLIDE + LIQUID RAVE ARMS!
      // Wide side-to-side beach/floor glide with flared sideways leg kicks!
      // =====================================================================
      const travel = Math.sin(t * Math.PI * 0.5); // glides ±0.62m across floor!
      const kickOut = Math.sin(t * Math.PI);
      const goRight = Math.cos(t * Math.PI * 0.5) >= 0;

      pelvisX = travel * 0.62;
      pelvisY = 0.85 - kick * 0.08 + hopArc * 0.12;
      pelvisZ = Math.sin(t * Math.PI) * 0.08;
      pelvisRotY = (goRight ? 0.35 : -0.35) + kickOut * 0.22;
      pelvisRotZ = -travel * 0.16;

      torsoRotX = 0.12 + kick * 0.12;
      torsoRotY = -pelvisRotY * 0.75;
      torsoRotZ = travel * 0.24;

      headRotX = 0.06 + lagKick * 0.24;
      headRotY = -pelvisRotY * 0.45;
      headRotZ = -travel * 0.18;

      // Iconic T-Step: one leg pumps sideways flaring the giant JNCO cuff, stance foot twists!
      const sideKick = Math.abs(kickOut);
      if (goRight) {
        lHipZ = -0.18 - sideKick * 0.52;
        lHipX = -0.45 * sideKick;
        lKneeX = 0.85 * sideKick + 0.18;
        lHipY = -0.35 * sideKick;
        rHipZ = 0.12;
        rHipX = -0.22 - kick * 0.25;
        rKneeX = 0.44 + kick * 0.45;
        rHipY = kickOut * 0.45; // stance foot heel-toe pivot!
      } else {
        rHipZ = 0.18 + sideKick * 0.52;
        rHipX = -0.45 * sideKick;
        rKneeX = 0.85 * sideKick + 0.18;
        rHipY = 0.35 * sideKick;
        lHipZ = -0.12;
        lHipX = -0.22 - kick * 0.25;
        lKneeX = 0.44 + kick * 0.45;
        lHipY = kickOut * 0.45;
      }

      // Flowing 90s liquid-rave figure-8 arms with glowing kandi trails!
      lShX = -0.85 + Math.sin(t * Math.PI) * 0.82;
      lShY = 0.35 + Math.cos(t * Math.PI * 0.5) * 0.45;
      lShZ = -0.68 - Math.cos(t * Math.PI) * 0.42;
      lElX = -1.15 - Math.sin(t * Math.PI + 0.9) * 0.65;

      rShX = -0.85 - Math.sin(t * Math.PI) * 0.82;
      rShY = -0.35 - Math.cos(t * Math.PI * 0.5) * 0.45;
      rShZ = 0.68 + Math.cos(t * Math.PI) * 0.42;
      rElX = -1.15 + Math.sin(t * Math.PI + 0.9) * 0.65;
    } else if (moveIdx === 2) {
      // =====================================================================
      // MOVE 2: DEEP BASS DROP BOUNCE & HANDS-UP SKY HYPE!
      // Deep squishy knee-drop into explosive upward jump + wide arm waves!
      // =====================================================================
      const pump = 0.5 + 0.5 * doubleWave;
      pelvisX = fullWave * 0.32;
      // Big dramatic crouch-to-hop vertical range (0.74m -> 1.02m!)
      pelvisY = 0.82 - kick * 0.10 + hopArc * 0.18;
      pelvisZ = fullCos * 0.12;
      pelvisRotY = halfWave * 0.38;
      pelvisRotZ = -fullWave * 0.14;

      torsoRotX = 0.04 + kick * 0.22 - hopArc * 0.14;
      torsoRotY = -lagHalfWave * 0.36;
      torsoRotZ = fullWave * 0.22;

      headRotX = -0.06 + lagKick * 0.32;
      headRotY = -lagHalfWave * 0.30;
      headRotZ = fullWave * 0.20;

      // Wide powerful rave stance with big knee bounce & alternating heel pops
      lHipX = -0.35 - kick * 0.42 + Math.max(0, halfWave) * 0.12;
      rHipX = -0.35 - kick * 0.42 + Math.max(0, -halfWave) * 0.12;
      lKneeX = 0.68 + kick * 0.72 - hopArc * 0.35;
      rKneeX = 0.68 + kick * 0.72 - hopArc * 0.35;
      lHipZ = -0.24 - kick * 0.08;
      rHipZ = 0.24 + kick * 0.08;
      lHipY = -0.24;
      rHipY = 0.24;

      // Both kandi-stacked arms flying high & swaying wide overhead!
      lShYPos = 0.46 + hopArc * 0.03;
      rShYPos = 0.46 + hopArc * 0.03;
      lShX = -2.35 - pump * 0.55;
      lShY = 0.25;
      lShZ = -0.45 - fullWave * 0.38;
      lElX = -0.55 - (1 - pump) * 0.58;

      rShX = -2.35 - pump * 0.55;
      rShY = -0.25;
      rShZ = 0.45 - fullWave * 0.38;
      rElX = -0.55 - (1 - pump) * 0.58;
    } else {
      // =====================================================================
      // MOVE 3: MIAMI HOUSE SWAGGER + BAR-4 360° SPIN FLOURISH!
      // Loose hip-sway groove, shoulder dips, and a smooth 360° spin on Bar 4!
      // =====================================================================
      const spinT = barInMove === 3 ? ((t % 4) / 4) : 0;
      // Smooth quintic 360° spin across the final bar of the 4-bar phrase
      const spinEase = spinT * spinT * spinT * (spinT * (spinT * 6 - 15) + 10);
      const spinAngle = barInMove === 3 ? spinEase * Math.PI * 2 : 0;

      pelvisX = fullWave * 0.42;
      pelvisY = 0.85 - kick * 0.09 + hopArc * 0.11;
      pelvisZ = Math.sin(t * Math.PI) * 0.12;
      pelvisRotY = spinAngle + halfWave * 0.44;
      pelvisRotZ = -fullWave * 0.15;

      torsoRotX = 0.10 + kick * 0.16;
      torsoRotY = -lagHalfWave * 0.42;
      torsoRotZ = fullWave * 0.24;

      headRotX = 0.05 + lagKick * 0.28;
      headRotY = -lagHalfWave * 0.34;
      headRotZ = fullWave * 0.22;

      // Big Swagger Step-Touch + alternating knee kick
      const lStep = Math.max(0, halfWave);
      const rStep = Math.max(0, -halfWave);
      lHipX = -0.58 * lStep - 0.12;
      rHipX = -0.58 * rStep - 0.12;
      lKneeX = 0.92 * lStep + 0.22;
      rKneeX = 0.92 * rStep + 0.22;
      lHipZ = -0.18 - Math.max(0, fullWave) * 0.28;
      rHipZ = 0.18 + Math.max(0, -fullWave) * 0.28;
      lHipY = -0.22 - lStep * 0.25;
      rHipY = 0.22 + rStep * 0.25;

      // One arm high pumping/pointing, other arm low grooving & swinging across chest!
      lShX = -0.55 + halfWave * 0.65;
      lShY = 0.45 + halfWave * 0.35;
      lShZ = -0.45 - Math.abs(fullWave) * 0.25;
      lElX = -1.25 + halfWave * 0.45;

      rShX = -1.85 - kick * 0.48;
      rShY = -0.30;
      rShZ = 0.48 + fullWave * 0.42;
      rElX = -0.78 + kick * 0.42;
    }

    // Smooth blend factor so 4-bar move switches glide seamlessly (skip blending spinAngle wrap!)
    const blend = curPose.initialized ? 0.26 : 1.0;
    curPose.initialized = true;

    const sm = (key, target) => {
      curPose[key] += (target - curPose[key]) * blend;
      return curPose[key];
    };

    const px = sm('pelvisX', pelvisX);
    const py = sm('pelvisY', pelvisY);
    const pz = sm('pelvisZ', pelvisZ);
    pelvis.position.set(px, py, pz);

    // Handle 360° spin without wrap-back interpolation artifact
    if (moveIdx === 3 && barInMove === 3) {
      curPose.pelvisRotY = pelvisRotY;
    } else {
      // Normalize angle cleanly back near 0 after a 360° spin
      while (curPose.pelvisRotY > Math.PI) curPose.pelvisRotY -= Math.PI * 2;
      while (curPose.pelvisRotY < -Math.PI) curPose.pelvisRotY += Math.PI * 2;
      curPose.pelvisRotY += (pelvisRotY - curPose.pelvisRotY) * blend;
    }
    pelvis.rotation.set(sm('pelvisRotX', pelvisRotX), curPose.pelvisRotY, sm('pelvisRotZ', pelvisRotZ));

    torso.rotation.set(sm('torsoRotX', torsoRotX), sm('torsoRotY', torsoRotY), sm('torsoRotZ', torsoRotZ));
    headJoint.rotation.set(sm('headRotX', headRotX), sm('headRotY', headRotY), sm('headRotZ', headRotZ));

    const fLHipX = sm('lHipX', lHipX);
    const fRHipX = sm('rHipX', rHipX);
    const fLKneeX = sm('lKneeX', lKneeX);
    const fRKneeX = sm('rKneeX', rKneeX);
    leftLeg.hipJoint.rotation.set(fLHipX, sm('lHipY', lHipY), sm('lHipZ', lHipZ));
    rightLeg.hipJoint.rotation.set(fRHipX, sm('rHipY', rHipY), sm('rHipZ', rHipZ));
    leftLeg.kneeJoint.rotation.x = fLKneeX;
    rightLeg.kneeJoint.rotation.x = fRKneeX;

    // Expressive ankle/sneaker flex + floor leveling
    leftLeg.footJoint.rotation.x = -(fLHipX + fLKneeX) * 0.52 + sm('lFootX', lFootX);
    rightLeg.footJoint.rotation.x = -(fRHipX + fRKneeX) * 0.52 + sm('rFootX', rFootX);

    // Shoulder shrug height + 3-axis loose arms!
    leftArm.shoulder.position.y = sm('lShYPos', lShYPos);
    rightArm.shoulder.position.y = sm('rShYPos', rShYPos);
    leftArm.shoulder.rotation.set(sm('lShX', lShX), sm('lShY', lShY), sm('lShZ', lShZ));
    leftArm.elbow.rotation.x = sm('lElX', lElX);
    rightArm.shoulder.rotation.set(sm('rShX', rShX), sm('rShY', rShY), sm('rShZ', rShZ));
    rightArm.elbow.rotation.x = sm('rElX', rElX);

    // Soft natural contact shadow tracks right beneath his feet and softens slightly on airborne hops
    contactShadow.position.set(px, 0.022, pz);
    const airScale = Math.max(0.72, 1.0 - Math.max(0, py - 0.88) * 1.5);
    contactShadow.scale.setScalar(airScale);
    contactShadow.material.opacity = 0.44 * airScale;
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
  let smoothLeftArmX = Math.PI * 0.34;

  function update(clockState) {
    const t = clockState.totalBeats;
    const kick = smoothBeatKick(clockState.beatPhase);
    const sway = Math.sin(t * Math.PI * 0.5);
    body.position.y = 0.94 - kick * 0.075;
    body.position.x = sway * 0.14;
    body.rotation.z = -sway * 0.10;
    body.rotation.y = Math.sin(t * Math.PI) * 0.18;
    head.rotation.x = 0.08 + kick * 0.28;
    head.rotation.y = -sway * 0.28;
    head.rotation.z = sway * 0.12;
    // Alternating DJ hand working EQ knobs / fist pump on drops (smoothly blended)
    const isDropBar = clockState.totalBars % 4 === 3;
    const targetRightArmX = isDropBar
      ? -Math.PI * 0.78 - kick * 0.30
      : Math.PI * 0.34 + Math.sin(t * Math.PI) * 0.12;
    const targetLeftArmX = (clockState.totalBars % 8 === 7)
      ? -Math.PI * 0.74 - kick * 0.26
      : Math.PI * 0.34 - Math.sin(t * Math.PI) * 0.12;
    smoothRightArmX += (targetRightArmX - smoothRightArmX) * 0.22;
    smoothLeftArmX += (targetLeftArmX - smoothLeftArmX) * 0.22;
    rightArm.rotation.x = smoothRightArmX;
    leftArm.rotation.x = smoothLeftArmX;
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
