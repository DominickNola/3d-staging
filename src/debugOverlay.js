import * as THREE from 'three';
import {
  CLEARANCE_ZONES,
  STAGE_DIMENSIONS,
  toWorld,
  validateVenueClearance,
  vecToWorld,
} from './stageSpace.js?v=4';

/**
 * Toggleable Tron-style X-Ray Debug Overlay.
 *
 * Visualizes:
 *  - The normalized [-1..1, 0..1, -1..1] stage coordinate box
 *  - Low Camera Lane (y ≈ 0.25, ±0.85 X/Z) in translucent cyan
 *  - High Camera Lane (y ≈ 0.78, ±0.85 X/Z) in translucent magenta
 *  - Central Swoop Atrium (±0.60 X/Z vertical corridor) in subtle gold wireframe
 *  - Shared Anchor markers (DJ_BOOTH, DANCE_FLOOR, RIG_SOCKETS)
 *  - All 5 phrase-locked camera rail splines (active rail highlighted)
 *  - Live camera Look-At target sphere
 *  - Automated red clip boxes if any venue geometry invades a camera lane
 */
export function createDebugOverlay(cameraRig) {
  const root = new THREE.Group();
  root.name = 'DebugOverlay';
  root.visible = false;

  const { halfWidth: hw, height: h, halfDepth: hd } = STAGE_DIMENSIONS;

  // 1. Outer Normalized Stage Box [-1..1, 0..1, -1..1]
  const outerBoxGeo = new THREE.BoxGeometry(hw * 2, h, hd * 2);
  const outerEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(outerBoxGeo),
    new THREE.LineBasicMaterial({ color: 0x7a8ca8, transparent: true, opacity: 0.45 })
  );
  outerEdges.position.set(0, h / 2, 0);
  root.add(outerEdges);

  // 2. Helper to render a clearance lane slab + bright wireframe frame
  function buildLaneSlab(zone, fillOpacity = 0.085, edgeOpacity = 0.85) {
    const group = new THREE.Group();
    const w = zone.xzLimit * 2 * hw;
    const d = zone.xzLimit * 2 * hd;
    const lh = (zone.yMax - zone.yMin) * h;
    const yMid = ((zone.yMin + zone.yMax) * 0.5) * h;

    const geo = new THREE.BoxGeometry(w, lh, d);
    const fill = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({
        color: zone.color,
        transparent: true,
        opacity: fillOpacity,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    fill.position.set(0, yMid, 0);
    group.add(fill);

    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(geo),
      new THREE.LineBasicMaterial({
        color: zone.color,
        transparent: true,
        opacity: edgeOpacity,
      })
    );
    edges.position.set(0, yMid, 0);
    group.add(edges);

    // Center plane grid inside horizontal lanes (low & high)
    if (zone.yCenter !== undefined) {
      const planeGrid = new THREE.GridHelper(w, 10, zone.color, zone.color);
      planeGrid.position.set(0, zone.yCenter * h, 0);
      planeGrid.material.transparent = true;
      planeGrid.material.opacity = 0.28;
      group.add(planeGrid);
    }

    return group;
  }

  // Low Lane (y ≈ 0.25), High Lane (y ≈ 0.78), and Central Atrium (vertical chute)
  root.add(buildLaneSlab(CLEARANCE_ZONES.lowLane, 0.085, 0.9));
  root.add(buildLaneSlab(CLEARANCE_ZONES.highLane, 0.085, 0.9));
  root.add(buildLaneSlab(CLEARANCE_ZONES.centralAtrium, 0.025, 0.4));

  // 3. Dynamic groups rebuilt when venue anchors change
  const anchorsGroup = new THREE.Group();
  anchorsGroup.name = 'DebugAnchors';
  root.add(anchorsGroup);

  const railsGroup = new THREE.Group();
  railsGroup.name = 'DebugCameraRails';
  root.add(railsGroup);

  const clipsGroup = new THREE.Group();
  clipsGroup.name = 'DebugClipAlerts';
  root.add(clipsGroup);

  // Live Look-At marker
  const lookMarker = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.22, 0),
    new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true })
  );
  root.add(lookMarker);

  // Live camera rail lines indexed by preset id
  const railEntries = new Map();
  const clipCache = new Map();
  let lastClips = [];
  let currentVenue = null;
  let dirty = true;

  // Shared geometries & materials for debug gizmos so rebuilding never leaks GPU memory
  const sharedSocketGeo = new THREE.OctahedronGeometry(0.24, 0);
  const sharedSocketMat = new THREE.MeshBasicMaterial({ color: 0xffe14d, wireframe: true });
  const sharedBeadGeo = new THREE.SphereGeometry(0.08, 6, 6);
  const sharedPinGeo = new THREE.ConeGeometry(0.16, 0.45, 6);
  const sharedBoothRingGeo = new THREE.RingGeometry(1.4 * 0.85, 1.4, 28);
  const sharedFloorRingGeo = new THREE.RingGeometry(2.2 * 0.85, 2.2, 28);
  const sharedBoothMat = new THREE.MeshBasicMaterial({ color: 0xff3ec8, side: THREE.DoubleSide, transparent: true, opacity: 0.9 });
  const sharedBoothWireMat = new THREE.MeshBasicMaterial({ color: 0xff3ec8, wireframe: true });
  const sharedFloorMat = new THREE.MeshBasicMaterial({ color: 0x00f5d4, side: THREE.DoubleSide, transparent: true, opacity: 0.9 });
  const sharedFloorWireMat = new THREE.MeshBasicMaterial({ color: 0x00f5d4, wireframe: true });
  const sharedClipFillMat = new THREE.MeshBasicMaterial({
    color: 0xff2233,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
  });
  const sharedClipWireMat = new THREE.LineBasicMaterial({ color: 0xff3344 });

  function buildAnchorGizmo(worldPos, ringGeo, ringMat, pinMat) {
    const g = new THREE.Group();
    g.position.copy(worldPos);

    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.05;
    g.add(ring);

    const pin = new THREE.Mesh(sharedPinGeo, pinMat);
    pin.rotation.x = Math.PI;
    pin.position.y = 1.75;
    g.add(pin);

    return g;
  }

  function disposeGroupGeometries(group, skipSet) {
    group.traverse((obj) => {
      if (obj.geometry && !skipSet.has(obj.geometry)) {
        obj.geometry.dispose();
      }
    });
  }

  const sharedGeos = new Set([
    sharedSocketGeo,
    sharedBeadGeo,
    sharedPinGeo,
    sharedBoothRingGeo,
    sharedFloorRingGeo,
  ]);

  /**
   * Run & cache AABB clearance validation for a venue (call once while visible at boot).
   */
  function preValidateVenue(venue, force = false) {
    if (!force && clipCache.has(venue.id)) {
      return clipCache.get(venue.id);
    }
    const clips = validateVenueClearance(venue.root);
    clipCache.set(venue.id, clips);
    return clips;
  }

  /**
   * Rebuild the X-Ray 3D visuals (anchors, 5 camera rails, clip boxes).
   * Only runs when X-Ray is actually visible so normal swaps do ZERO geometry work!
   */
  function rebuildVisuals(venue) {
    const anchors = venue.anchors;

    // 1. Anchor markers
    anchorsGroup.clear();
    anchorsGroup.add(buildAnchorGizmo(vecToWorld(anchors.DJ_BOOTH.pos), sharedBoothRingGeo, sharedBoothMat, sharedBoothWireMat));
    anchorsGroup.add(buildAnchorGizmo(vecToWorld(anchors.DANCE_FLOOR.pos), sharedFloorRingGeo, sharedFloorMat, sharedFloorWireMat));

    for (const arr of [...anchors.RIG_SOCKETS.trussHeads, anchors.RIG_SOCKETS.laserOrigin]) {
      const m = new THREE.Mesh(sharedSocketGeo, sharedSocketMat);
      vecToWorld(arr, m.position);
      anchorsGroup.add(m);
    }

    // 2. All 5 Camera Rails (dispose previous dynamic BufferGeometries)
    disposeGroupGeometries(railsGroup, sharedGeos);
    railsGroup.clear();
    railEntries.clear();

    for (const preset of cameraRig.presets) {
      const pts = cameraRig.samplePresetRail(preset, anchors, 72);
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = new THREE.LineBasicMaterial({
        color: preset.railColor,
        transparent: true,
        opacity: 0.35,
      });
      const line = new THREE.Line(geo, mat);
      railsGroup.add(line);

      const beadGroup = new THREE.Group();
      const beadMat = new THREE.MeshBasicMaterial({
        color: preset.railColor,
        transparent: true,
        opacity: 0.55,
      });
      for (let i = 0; i < pts.length; i += 9) {
        const dot = new THREE.Mesh(sharedBeadGeo, beadMat);
        dot.position.copy(pts[i]);
        beadGroup.add(dot);
      }
      railsGroup.add(beadGroup);

      railEntries.set(preset.id, { line, mat, beadGroup, beadMat, baseColor: preset.railColor });
    }

    // 3. Clip Alert Boxes (from cached validation)
    disposeGroupGeometries(clipsGroup, sharedGeos);
    clipsGroup.clear();
    for (const clip of lastClips) {
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      clip.intersectionBox.getSize(size);
      clip.intersectionBox.getCenter(center);

      const alertGeo = new THREE.BoxGeometry(size.x, size.y, size.z);
      const alertMesh = new THREE.Mesh(alertGeo, sharedClipFillMat);
      alertMesh.position.copy(center);
      clipsGroup.add(alertMesh);

      const alertWire = new THREE.LineSegments(new THREE.EdgesGeometry(alertGeo), sharedClipWireMat);
      alertWire.position.copy(center);
      clipsGroup.add(alertWire);
    }

    dirty = false;
  }

  /**
   * Sync overlay state to a venue. Uses cached clip results and defers mesh
   * rebuilds until X-Ray is visible so live venue swaps stay sub-millisecond!
   */
  function syncToVenue(venue) {
    currentVenue = venue;
    lastClips = preValidateVenue(venue, false);
    dirty = true;
    if (root.visible) {
      rebuildVisuals(venue);
    }
    return lastClips;
  }

  function setVisible(visible) {
    root.visible = Boolean(visible);
    if (root.visible && dirty && currentVenue) {
      rebuildVisuals(currentVenue);
    }
    return root.visible;
  }

  function toggle() {
    return setVisible(!root.visible);
  }

  function update(camReport, clockState) {
    if (!root.visible) return;
    if (dirty && currentVenue) {
      rebuildVisuals(currentVenue);
    }

    // Highlight active camera rail, dim inactive ones
    const activeId = camReport.preset.id;
    for (const [id, entry] of railEntries.entries()) {
      const isActive = id === activeId;
      entry.mat.opacity = isActive ? 1.0 : 0.24;
      entry.mat.color.setHex(isActive ? 0xffffff : entry.baseColor);
      entry.beadGroup.visible = isActive;
      entry.beadMat.opacity = 0.65 + clockState.beatPulse * 0.35;
    }

    // Move Look-At target diamond
    lookMarker.position.copy(camReport.worldLook);
    lookMarker.rotation.y += 0.04;
    lookMarker.scale.setScalar(0.9 + clockState.beatPulse * 0.35);
  }

  return {
    root,
    getClips: () => lastClips,
    isVisible: () => root.visible,
    preValidateVenue,
    setVisible,
    toggle,
    syncToVenue,
    update,
  };
}
