import * as THREE from 'three';

/**
 * StageSpace — The shared 3D Soundstage spatial contract.
 *
 * All cameras, anchors, dancers, lighting sockets, and venues speak in
 * normalized stage coordinates:
 *   X in [-1, 1]  (left to right)
 *   Y in [ 0, 1]  (floor to ceiling)
 *   Z in [-1, 1]  (back/DJ booth to front/back-of-crowd)
 *
 * Internally mapped to a fixed real-world metric volume (24m x 10m x 24m)
 * so human characters, lens focal lengths, and lighting falloff stay
 * physically consistent across every venue — while venues remain free to
 * place backdrops (skyline, ocean, deep tunnels) outside the ±1 box.
 */
export const STAGE_DIMENSIONS = Object.freeze({
  halfWidth: 12,   // X: -12m .. +12m (24m total width)
  height: 10,      // Y:   0m .. +10m (10m ceiling height)
  halfDepth: 12,   // Z: -12m .. +12m (24m total depth)
});

/**
 * Reserved camera airspace in normalized coordinates.
 * Venues MUST keep solid walls, columns, trusses, and railings out of
 * these zones so any camera preset can fly safely mid-swap.
 */
export const CLEARANCE_ZONES = Object.freeze({
  lowLane: {
    id: 'LOW_LANE',
    label: 'Low Camera Lane (y ≈ 0.25)',
    yCenter: 0.25,
    yMin: 0.19,
    yMax: 0.31,
    xzLimit: 0.85,
    color: 0x00e5ff,
  },
  highLane: {
    id: 'HIGH_LANE',
    label: 'High Camera Lane (y ≈ 0.78)',
    yCenter: 0.78,
    yMin: 0.72,
    yMax: 0.84,
    xzLimit: 0.85,
    color: 0xff2ec7,
  },
  centralAtrium: {
    id: 'CENTRAL_ATRIUM',
    label: 'Vertical Swoop Atrium',
    yMin: 0.19,
    yMax: 0.84,
    xzLimit: 0.60,
    color: 0xffe14d,
  },
});

/**
 * Default normalized anchor layout shared by standard nightclub venues.
 * Individual venues may override anchor offsets while keeping the same keys.
 */
export const DEFAULT_ANCHORS = Object.freeze({
  DJ_BOOTH: {
    pos: [0, 0.0, -0.78],       // floor footprint of booth
    deckY: 0.13,                // tabletop height (normalized)
    djY: 0.02,                  // DJ standing platform height
    lookY: 0.18,                // hero focal target height
    forward: [0, 0, 1],         // booth faces +Z toward dance floor
  },
  DANCE_FLOOR: {
    pos: [0, 0.0, 0.14],        // center of main floor
    heroY: 0.11,                // waist/chest framing target for hero dancer
    radius: 0.50,
    slots: [
      { id: 'hero',   pos: [0.0,   0.0, 0.14], yaw: Math.PI },
      { id: 'left',   pos: [-0.18, 0.0, 0.23], yaw: Math.PI * 0.9 },
      { id: 'right',  pos: [ 0.18, 0.0, 0.23], yaw: -Math.PI * 0.9 },
    ],
  },
  RIG_SOCKETS: {
    // Overhead moving-head / laser truss mount points (above high lane y > 0.86)
    trussHeads: [
      [-0.70, 0.92, -0.68],
      [-0.25, 0.92, -0.72],
      [ 0.25, 0.92, -0.72],
      [ 0.70, 0.92, -0.68],
      [-0.74, 0.92,  0.20],
      [ 0.74, 0.92,  0.20],
    ],
    laserOrigin: [0.0, 0.90, -0.82],
    floorUplights: [
      [-0.86, 0.02, -0.65],
      [ 0.86, 0.02, -0.65],
      [-0.86, 0.02,  0.25],
      [ 0.86, 0.02,  0.25],
      [-0.86, 0.02,  0.80],
      [ 0.86, 0.02,  0.80],
    ],
  },
});

/**
 * Convert normalized stage coordinates (nx, ny, nz) to Three.js world meters.
 */
export function toWorld(nx, ny, nz, target = new THREE.Vector3()) {
  return target.set(
    nx * STAGE_DIMENSIONS.halfWidth,
    ny * STAGE_DIMENSIONS.height,
    nz * STAGE_DIMENSIONS.halfDepth
  );
}

/**
 * Convert an [nx, ny, nz] array to a Three.js world-space Vector3.
 */
export function vecToWorld(arr, target = new THREE.Vector3()) {
  return toWorld(arr[0], arr[1], arr[2], target);
}

/**
 * Convert a world-space Vector3 back into normalized stage coordinates.
 */
export function toNormalized(worldVec, target = new THREE.Vector3()) {
  return target.set(
    worldVec.x / STAGE_DIMENSIONS.halfWidth,
    worldVec.y / STAGE_DIMENSIONS.height,
    worldVec.z / STAGE_DIMENSIONS.halfDepth
  );
}

/**
 * Build Three.js Box3 volumes in world meters for each reserved camera zone.
 */
export function getClearanceBoxes() {
  const makeBox = (zone) =>
    new THREE.Box3(
      toWorld(-zone.xzLimit, zone.yMin, -zone.xzLimit),
      toWorld(zone.xzLimit, zone.yMax, zone.xzLimit)
    );

  return [
    { zone: CLEARANCE_ZONES.lowLane, box: makeBox(CLEARANCE_ZONES.lowLane) },
    { zone: CLEARANCE_ZONES.highLane, box: makeBox(CLEARANCE_ZONES.highLane) },
    { zone: CLEARANCE_ZONES.centralAtrium, box: makeBox(CLEARANCE_ZONES.centralAtrium) },
  ];
}

/**
 * Validate every solid mesh inside a venue group against the reserved camera
 * clearance zones. Meshes marked `userData.ignoreClearance = true` (e.g., sky
 * dome, floor plane, decorative fog sprites) are skipped.
 *
 * Returns an array of collision reports: { mesh, meshName, zoneId, intersectionBox }.
 */
export function validateVenueClearance(venueRoot) {
  const zones = getClearanceBoxes();
  const clips = [];
  const meshBox = new THREE.Box3();

  venueRoot.updateMatrixWorld(true);

  venueRoot.traverse((obj) => {
    if (!obj.isMesh || !obj.visible) return;
    if (obj.userData && obj.userData.ignoreClearance) return;

    meshBox.setFromObject(obj);
    if (meshBox.isEmpty()) return;

    for (const { zone, box } of zones) {
      if (meshBox.intersectsBox(box)) {
        const inter = meshBox.clone().intersect(box);
        const size = new THREE.Vector3();
        inter.getSize(size);
        // Ignore microscopic floating-point grazing (< 2cm)
        if (size.x > 0.02 && size.y > 0.02 && size.z > 0.02) {
          clips.push({
            mesh: obj,
            meshName: obj.name || 'UnnamedMesh',
            zoneId: zone.id,
            intersectionBox: inter,
          });
        }
      }
    }
  });

  return clips;
}

/**
 * Merge a venue's optional anchor overrides onto DEFAULT_ANCHORS.
 */
export function resolveAnchors(overrides = {}) {
  return {
    DJ_BOOTH: {
      ...DEFAULT_ANCHORS.DJ_BOOTH,
      ...(overrides.DJ_BOOTH || {}),
    },
    DANCE_FLOOR: {
      ...DEFAULT_ANCHORS.DANCE_FLOOR,
      ...(overrides.DANCE_FLOOR || {}),
    },
    RIG_SOCKETS: {
      ...DEFAULT_ANCHORS.RIG_SOCKETS,
      ...(overrides.RIG_SOCKETS || {}),
    },
  };
}
