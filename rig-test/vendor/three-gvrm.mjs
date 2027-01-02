// ../../.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/795f0d1e-1265-4559-9e5c-e05d8ca6d398/scratch/three_gvrm_build/src/loader.ts
import { SplatMesh, SplatSkinningMode as SplatSkinningMode2 } from "@sparkjsdev/spark";

// ../../.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/795f0d1e-1265-4559-9e5c-e05d8ca6d398/scratch/three_gvrm_build/src/format.ts
import { strFromU8, unzipSync } from "fflate";

// ../../.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/795f0d1e-1265-4559-9e5c-e05d8ca6d398/scratch/three_gvrm_build/src/gvrm3.ts
import * as THREE2 from "three";

// ../../.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/795f0d1e-1265-4559-9e5c-e05d8ca6d398/scratch/three_gvrm_build/src/normals.ts
import * as THREE from "three";
var WIDTH = 2048;
var signNotZero = (v2) => v2 < 0 ? -1 : 1;
function encodeNormals(normals) {
  const n = normals.length / 3;
  const out = new Uint8Array(n * 2);
  for (let i = 0; i < n; i++) {
    let x = normals[i * 3];
    let y = normals[i * 3 + 1];
    const z = normals[i * 3 + 2];
    const l1 = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1;
    x /= l1;
    y /= l1;
    if (z < 0) {
      const ox = x;
      x = (1 - Math.abs(y)) * signNotZero(ox);
      y = (1 - Math.abs(ox)) * signNotZero(y);
    }
    out[i * 2] = Math.round((x * 0.5 + 0.5) * 255);
    out[i * 2 + 1] = Math.round((y * 0.5 + 0.5) * 255);
  }
  return out;
}
function decodeNormals(bytes) {
  const n = bytes.length / 2;
  const out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    let x = bytes[i * 2] / 255 * 2 - 1;
    let y = bytes[i * 2 + 1] / 255 * 2 - 1;
    const z = 1 - Math.abs(x) - Math.abs(y);
    if (z < 0) {
      const ox = x;
      x = (1 - Math.abs(y)) * signNotZero(ox);
      y = (1 - Math.abs(ox)) * signNotZero(y);
    }
    const l = Math.hypot(x, y, z) || 1;
    out[i * 3] = x / l;
    out[i * 3 + 1] = y / l;
    out[i * 3 + 2] = z / l;
  }
  return out;
}
function normalTexture(normals, splats, extra) {
  const data = new Float32Array(WIDTH * Math.max(1, Math.ceil(splats.numSplats / WIDTH)) * 4), v2 = new THREE.Vector3(), inverse = new THREE.Quaternion();
  splats.forEachSplat((i, _centre, _scales, q2) => {
    v2.fromArray(normals, i * 3).applyQuaternion(inverse.copy(q2).normalize().invert()).toArray(data, i * 4);
    data[i * 4 + 3] = extra ? extra[i] : 1;
  });
  const texture = new THREE.DataTexture(data, WIDTH, data.length / WIDTH / 4, THREE.RGBAFormat, THREE.FloatType);
  texture.needsUpdate = true;
  return { texture, width: WIDTH };
}

// ../../.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/795f0d1e-1265-4559-9e5c-e05d8ca6d398/scratch/three_gvrm_build/src/gvrm3.ts
var GLB_MAGIC = 1179937895;
var JSON_CHUNK = 1313821514;
var BIN_CHUNK = 5130562;
var BYTE = 5120;
var UBYTE = 5121;
var SPLAT = "KHR_gaussian_splatting";
var SPZ = "KHR_gaussian_splatting_compression_spz_2";
var HALF_TURN = new THREE2.Quaternion(0, 1, 0, 0);
function isGvrm3(bytes) {
  return bytes.length >= 12 && bytes[0] === 103 && bytes[1] === 108 && bytes[2] === 84 && bytes[3] === 70;
}
function readGlb(glb) {
  const view = new DataView(glb.buffer, glb.byteOffset, glb.byteLength);
  if (view.getUint32(0, true) !== GLB_MAGIC) throw new Error("gvrm: not a glb");
  let at = 12;
  let json;
  let bin = new Uint8Array(0);
  while (at + 8 <= glb.length) {
    const len = view.getUint32(at, true);
    const type = view.getUint32(at + 4, true);
    const body = glb.subarray(at + 8, at + 8 + len);
    if (type === JSON_CHUNK) json = JSON.parse(new TextDecoder().decode(body));
    else if (type === BIN_CHUNK) bin = body;
    at += 8 + len + (4 - len % 4) % 4;
  }
  if (!json) throw new Error("gvrm: the glb has no JSON chunk");
  return { json, bin };
}
function writeGlb(json, bin) {
  const text = new TextEncoder().encode(JSON.stringify(json));
  const jl = text.length + (4 - text.length % 4) % 4;
  const bl = bin ? bin.length + (4 - bin.length % 4) % 4 : 0;
  const out = new Uint8Array(12 + 8 + jl + (bin ? 8 + bl : 0));
  const view = new DataView(out.buffer);
  view.setUint32(0, GLB_MAGIC, true);
  view.setUint32(4, 2, true);
  view.setUint32(8, out.length, true);
  view.setUint32(12, jl, true);
  view.setUint32(16, JSON_CHUNK, true);
  out.fill(32, 20, 20 + jl);
  out.set(text, 20);
  if (bin) {
    view.setUint32(20 + jl, bl, true);
    view.setUint32(24 + jl, BIN_CHUNK, true);
    out.set(bin, 28 + jl);
  }
  return out;
}
var V = (a2, d) => a2 ?? d;
function nodeLocal(n) {
  if (n.matrix) return new THREE2.Matrix4().fromArray(n.matrix);
  return new THREE2.Matrix4().compose(new THREE2.Vector3().fromArray(V(n.translation, [0, 0, 0])), new THREE2.Quaternion().fromArray(V(n.rotation, [0, 0, 0, 1])), new THREE2.Vector3().fromArray(V(n.scale, [1, 1, 1])));
}
function unpackGvrm3(glb) {
  const { json, bin } = readGlb(glb);
  const av = json.extensions?.GVRM_avatar;
  if (!av) throw new Error("gvrm: not a .gvrm (no GVRM_avatar)");
  if (String(av.specVersion).split(".")[0] !== "3") throw new Error(`gvrm: unsupported version ${av.specVersion}`);
  const nodes = json.nodes;
  const meshIndex = av.splatMesh ?? 0;
  const prim = json.meshes[meshIndex].primitives[0];
  const splatsNodeIndex = nodes.findIndex((nd) => nd.mesh === meshIndex);
  const splatsNode = nodes[splatsNodeIndex];
  const skinJson = json.skins[splatsNode.skin ?? 0];
  const viewBytes = (v2) => {
    const bv = json.bufferViews[v2];
    return bin.subarray(bv.byteOffset ?? 0, (bv.byteOffset ?? 0) + bv.byteLength);
  };
  const accBytes = (a2, size) => {
    const ac = json.accessors[a2];
    const bv = json.bufferViews[ac.bufferView];
    const stride = bv.byteStride ?? size;
    const from = (bv.byteOffset ?? 0) + (ac.byteOffset ?? 0);
    if (stride === size) return bin.subarray(from, from + ac.count * size);
    const out = new Uint8Array(ac.count * size);
    for (let i = 0; i < ac.count; i++) out.set(bin.subarray(from + i * stride, from + i * stride + size), i * size);
    return out;
  };
  const spzExt = prim.extensions?.[SPLAT]?.extensions?.[SPZ] ?? prim.extensions?.[SPLAT]?.extensions?.KHR_gaussian_splatting_compression_spz;
  if (!spzExt) throw new Error("gvrm: the splats are not SPZ-compressed (uncompressed attributes are not read yet)");
  const splats = viewBytes(spzExt.bufferView).slice();
  const n = json.accessors[prim.attributes.POSITION].count;
  const parentOf = new Array(nodes.length).fill(-1);
  nodes.forEach((nd, i) => (nd.children ?? []).forEach((c) => parentOf[c] = i));
  const worldRest = [];
  const restOf = (i) => worldRest[i] ??= parentOf[i] < 0 ? nodeLocal(nodes[i]) : restOf(parentOf[i]).clone().multiply(nodeLocal(nodes[i]));
  const mesh = restOf(splatsNodeIndex);
  const mp = new THREE2.Vector3();
  const mq = new THREE2.Quaternion();
  const ms = new THREE2.Vector3();
  mesh.decompose(mp, mq, ms);
  const placeQ = mq.clone().multiply(HALF_TURN.clone().invert());
  const place = new THREE2.Matrix4().compose(mp, placeQ, new THREE2.Vector3(1, 1, 1));
  const placeInv = place.clone().invert();
  const humanBones = json.extensions?.VRMC_vrm?.humanoid?.humanBones ?? {};
  const humanName = /* @__PURE__ */ new Map();
  for (const [name, b] of Object.entries(humanBones)) humanName.set(b.node, name);
  const jointNodes = skinJson.joints;
  const nameOf = (node) => humanName.get(node) ?? nodes[node].name ?? `node${node}`;
  const ibmBytes = accBytes(skinJson.inverseBindMatrices, 64);
  const ibm = new Float32Array(ibmBytes.buffer.slice(ibmBytes.byteOffset, ibmBytes.byteOffset + ibmBytes.byteLength));
  const bind2 = /* @__PURE__ */ new Map();
  jointNodes.forEach((node, j) => bind2.set(node, mesh.clone().multiply(new THREE2.Matrix4().fromArray(ibm, j * 16).invert())));
  const rot = (mtx) => {
    const p = new THREE2.Vector3();
    const q2 = new THREE2.Quaternion();
    const s = new THREE2.Vector3();
    mtx.decompose(p, q2, s);
    return { p, q: q2 };
  };
  const hipsNode = humanBones.hips?.node;
  if (hipsNode === void 0) throw new Error("gvrm: no hips in the humanoid");
  const hipsRest = rot(restOf(hipsNode));
  const sceneQ = hipsRest.q.clone();
  const sceneInv = new THREE2.Matrix4().makeRotationFromQuaternion(sceneQ).invert();
  const humanNodes = [...humanName.keys()].sort((a2, b) => a2 - b);
  const newIndex = new Map(humanNodes.map((node, k) => [node, k]));
  const humanParent = (node) => {
    for (let p = parentOf[node]; p >= 0; p = parentOf[p]) if (humanName.has(p)) return p;
    return -1;
  };
  const restL = (node) => sceneInv.clone().multiply(restOf(node));
  const vrmNodes = humanNodes.map((node) => {
    const hp = humanParent(node);
    const local = hp < 0 ? restL(node) : restL(hp).clone().invert().multiply(restL(node));
    const { p, q: q2 } = rot(local);
    const out = { name: nodes[node].name ?? humanName.get(node), translation: p.toArray() };
    if (Math.abs(q2.w) < 1 - 1e-12) out.rotation = q2.toArray();
    const kids = humanNodes.filter((c) => humanParent(c) === node).map((c) => newIndex.get(c));
    if (kids.length) out.children = kids;
    return out;
  });
  const vrmJson = {
    asset: { version: "2.0", generator: json.asset?.generator ?? "three-gvrm" },
    extensionsUsed: ["VRMC_vrm"],
    extensions: { VRMC_vrm: { specVersion: "1.0", meta: json.extensions.VRMC_vrm.meta, humanoid: { humanBones: Object.fromEntries([...humanName].map(([node, name]) => [name, { node: newIndex.get(node) }])) } } },
    scene: 0,
    scenes: [{ nodes: humanNodes.filter((node) => humanParent(node) < 0).map((node) => newIndex.get(node)) }],
    nodes: vrmNodes
  };
  const boneOperations = [];
  const bindL = (node) => sceneInv.clone().multiply(bind2.get(node) ?? restOf(node));
  for (const node of humanNodes) {
    if (!bind2.has(node)) continue;
    const hp = humanParent(node);
    const pw = hp < 0 ? new THREE2.Quaternion() : rot(restL(hp)).q;
    const restLocal = hp < 0 ? rot(restL(node)).q : rot(restL(hp)).q.invert().multiply(rot(restL(node)).q);
    const bindLocal = hp < 0 ? rot(bindL(node)).q : rot(bindL(hp)).q.invert().multiply(rot(bindL(node)).q);
    const nq = pw.clone().multiply(bindLocal).multiply(restLocal.invert()).multiply(pw.clone().invert());
    if (Math.hypot(nq.x, nq.y, nq.z) < 1e-6) continue;
    const e = new THREE2.Euler().setFromQuaternion(nq, "XYZ");
    boneOperations.push({ boneName: humanName.get(node), position: { x: 0, y: 0, z: 0 }, rotation: { x: THREE2.MathUtils.radToDeg(e.x), y: THREE2.MathUtils.radToDeg(e.y), z: THREE2.MathUtils.radToDeg(e.z) } });
  }
  const hipsShift = bind2.has(hipsNode) ? rot(bind2.get(hipsNode)).p.sub(hipsRest.p) : new THREE2.Vector3();
  const position = hipsShift.length() < 1e-6 ? [0, 0, 0] : hipsShift.toArray();
  const axis = (a2) => new THREE2.Vector3().fromArray(a2).normalize().applyQuaternion(placeQ.clone().invert()).toArray();
  const helpers = [];
  for (const node of jointNodes) {
    if (humanName.has(node)) continue;
    const p = parentOf[node];
    const pb = bind2.get(p);
    if (!pb) throw new Error(`gvrm: helper bone ${nameOf(node)}: its parent is not a joint`);
    const lt = new THREE2.Vector3().fromArray(V(nodes[node].translation, [0, 0, 0]));
    const joint = lt.clone().applyMatrix4(pb).applyMatrix4(placeInv).toArray();
    const cs = nodes[node].extensions?.GVRM_node_constraint?.constraints ?? [];
    if (nodes[node].extensions?.VRMC_node_constraint) console.warn(`gvrm: helper bone ${nameOf(node)}: VRMC_node_constraint is not applied yet (it follows its parent)`);
    const terms = cs.flatMap((c) => c.swingAxis ? [c] : [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((a2) => ({ ...c, swingAxis: a2 })));
    const spec = { name: nameOf(node), parent: nameOf(p), driver: terms.length ? nameOf(terms[0].source) : nameOf(p), joint, share: terms.length ? terms[0].weight : 0 };
    if (terms.length) {
      spec.swing = axis(terms[0].twistAxis);
      spec.axis = axis(terms[0].swingAxis);
      if (terms.length > 1) spec.more = terms.slice(1).map((c) => ({ axis: axis(c.swingAxis), share: c.weight, driver: nameOf(c.source), swing: axis(c.twistAxis) }));
    }
    helpers.push(spec);
  }
  const jb = accBytes(prim.attributes.JOINTS_0, 4);
  const wb = accBytes(prim.attributes.WEIGHTS_0, 4);
  if (json.accessors[prim.attributes.JOINTS_0].componentType !== UBYTE || json.accessors[prim.attributes.WEIGHTS_0].componentType !== UBYTE) throw new Error("gvrm: JOINTS_0 / WEIGHTS_0 other than unsigned bytes are not read yet");
  const skinBin = new Uint8Array(n * 8);
  for (let i = 0; i < n; i++) {
    skinBin.set(jb.subarray(i * 4, i * 4 + 4), i * 8);
    skinBin.set(wb.subarray(i * 4, i * 4 + 4), i * 8 + 4);
  }
  let normals;
  if (prim.attributes.NORMAL !== void 0) {
    const ac = json.accessors[prim.attributes.NORMAL];
    if (ac.componentType !== BYTE) throw new Error("gvrm: NORMAL other than normalized bytes is not read yet");
    const b = accBytes(prim.attributes.NORMAL, 3);
    const s8 = new Int8Array(b.buffer, b.byteOffset, b.length);
    const f = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const x = -s8[i * 3], y = s8[i * 3 + 1], z = -s8[i * 3 + 2];
      const l = Math.hypot(x, y, z) || 1;
      f[i * 3] = x / l;
      f[i * 3 + 1] = y / l;
      f[i * 3 + 2] = z / l;
    }
    normals = encodeNormals(f);
  }
  const conv = json.extensions.GVRM_x_conversion ?? {};
  const { generator, skin: skinMeta, vrm: vrmMeta, ...rest } = conv;
  const raw = json.extensions.GVRM_x_rawskin;
  const jointNames = jointNodes.map(nameOf);
  const rig = (meta, bones) => ({ version: 1, method: meta?.method ?? "unknown", ...meta?.options ? { options: meta.options } : {}, numSplats: n, bones });
  const manifest = {
    format: "gvrm",
    version: 2,
    generator: generator ?? json.asset?.generator ?? "unknown",
    files: { vrm: "skeleton.vrm", splats: "splats.spz", skin: "skin.bin", ...normals ? { normals: "normals.bin" } : {}, ...raw ? { rigRaw: "rigRaw.bin" } : {} },
    splats: { count: n, transform: { position: mp.toArray(), quaternion: placeQ.toArray() } },
    vrm: { ...vrmMeta ?? {}, skeleton: true, scale: 1, position, quaternion: sceneQ.toArray(), boneOperations },
    skin: rig(skinMeta, jointNames),
    ...raw ? { rigRaw: rig(raw, raw.bones) } : {},
    ...helpers.length ? { helpers } : {},
    ...json.extensions.GVRM_x_body ? { body: json.extensions.GVRM_x_body } : {},
    ...rest
  };
  return { manifest, vrm: writeGlb(vrmJson), splats, skin: skinBin, normals, rigRaw: raw ? viewBytes(raw.bufferView).slice() : void 0 };
}

// ../../.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/795f0d1e-1265-4559-9e5c-e05d8ca6d398/scratch/three_gvrm_build/src/format.ts
function groundAtOrigin(manifest) {
  const p = manifest.vrm.position ?? [0, 0, 0];
  if (p[0] === 0 && p[1] === 0 && p[2] === 0) return manifest;
  const t2 = manifest.splats.transform.position;
  const before = manifest.conversion?.originShift ?? [0, 0, 0];
  return {
    ...manifest,
    vrm: { ...manifest.vrm, position: [0, 0, 0] },
    splats: { ...manifest.splats, transform: { ...manifest.splats.transform, position: [t2[0] - p[0], t2[1] - p[1], t2[2] - p[2]] } },
    conversion: { ...manifest.conversion ?? {}, originShift: [before[0] + p[0], before[1] + p[1], before[2] + p[2]] }
  };
}
function unpackGvrm(bytes) {
  if (bytes instanceof Uint8Array && isGvrm3(bytes)) return { ...unpackGvrm3(bytes), container: 3 };
  const entries = bytes instanceof Uint8Array ? unzipSync(bytes) : bytes;
  const m = entries["manifest.json"];
  if (!m) throw new Error("gvrm: not a version 2 or 3 file");
  const manifest = JSON.parse(strFromU8(m));
  if (!manifest.skin && manifest.rig) manifest.skin = manifest.rig;
  const skinEntry = manifest.files.skin ?? manifest.files.rig;
  if (!skinEntry) throw new Error("gvrm: no skin (files.skin) in the manifest");
  delete manifest.rig;
  delete manifest.files.rig;
  manifest.files.skin = "skin.bin";
  if (manifest.format !== "gvrm" || manifest.version !== 2) throw new Error(`gvrm: unsupported ${manifest.format} v${manifest.version}`);
  const get = (name) => {
    const e = entries[name];
    if (!e) throw new Error(`gvrm: ${name} missing`);
    return e;
  };
  const normals = manifest.files.normals ? entries[manifest.files.normals] : void 0;
  const rigRaw = manifest.files.rigRaw ? entries[manifest.files.rigRaw] : void 0;
  const vrm = manifest.files.vrm ? get(manifest.files.vrm) : void 0;
  return { manifest: groundAtOrigin(manifest), vrm, splats: get(manifest.files.splats), skin: get(skinEntry), normals, rigRaw, container: 2 };
}
function decodeRig(json, bin, slotOf) {
  if (json.version !== 1) throw new Error(`rig: unsupported version ${json.version}`);
  if (bin.length !== json.numSplats * 8) throw new Error(`rig: bin size ${bin.length} != ${json.numSplats * 8}`);
  const slots = json.bones.map(slotOf);
  const n = json.numSplats;
  const idx = new Uint8Array(n * 4);
  const w = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    let sum = 0;
    for (let k = 0; k < 4; k++) {
      const slot = slots[bin[i * 8 + k]];
      const ww = bin[i * 8 + 4 + k] / 255;
      if (slot < 0 || ww <= 0) continue;
      idx[i * 4 + k] = slot;
      w[i * 4 + k] = ww;
      sum += ww;
    }
    if (sum > 0) for (let k = 0; k < 4; k++) w[i * 4 + k] /= sum;
    else w[i * 4] = 1;
  }
  return { idx, w, n };
}

// ../../.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/795f0d1e-1265-4559-9e5c-e05d8ca6d398/scratch/three_gvrm_build/src/gvrm.ts
import * as THREE9 from "three";

// ../../.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/795f0d1e-1265-4559-9e5c-e05d8ca6d398/scratch/three_gvrm_build/src/mixamo.ts
import * as THREE4 from "three";
import { FBXLoader } from "three/addons/loaders/FBXLoader.js";

// ../../.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/795f0d1e-1265-4559-9e5c-e05d8ca6d398/scratch/three_gvrm_build/src/retarget.ts
import * as THREE3 from "three";
var LEGS = [
  ["LeftUpLeg", "LeftLeg", "LeftFoot"],
  ["RightUpLeg", "RightLeg", "RightFoot"]
];
var ARMS = [
  ["LeftArm", "LeftForeArm", "LeftHand"],
  ["RightArm", "RightForeArm", "RightHand"]
];
var HEAD = ["Head", "HeadTop_End"];
var smooth = (x, a2, b) => {
  const t2 = Math.min(Math.max((x - a2) / (b - a2), 0), 1);
  return t2 * t2 * (3 - 2 * t2);
};
var short = (n) => n.replace(/^mixamorig\d*:?/, "");
function emptyRig() {
  return { names: [], bones: [], parent: [], off: [], restQ: [], ix: /* @__PURE__ */ new Map(), G0: [], P0: [], kid: [], hipY: 0 };
}
function linkKids(rig) {
  rig.kid = rig.names.map(() => -1);
  rig.parent.forEach((p, j) => {
    if (p >= 0 && rig.kid[p] < 0) rig.kid[p] = j;
  });
}
function rigOfFbx(root) {
  const rig = emptyRig();
  const byObj = /* @__PURE__ */ new Map();
  root.traverse((o) => {
    if (!o.isBone) return;
    const name = short(o.name);
    if (rig.ix.has(name)) return;
    const j = rig.names.length;
    rig.ix.set(name, j);
    byObj.set(o, j);
    rig.names.push(name);
    rig.bones.push(o);
    const p = o.parent && byObj.has(o.parent) ? byObj.get(o.parent) : -1;
    rig.parent.push(p);
    rig.off.push(o.position.clone());
    rig.restQ.push(o.quaternion.clone());
    rig.G0.push(p < 0 ? o.quaternion.clone() : rig.G0[p].clone().multiply(o.quaternion));
    rig.P0.push(p < 0 ? new THREE3.Vector3() : o.position.clone().applyQuaternion(rig.G0[p]).add(rig.P0[p]));
  });
  linkKids(rig);
  rig.hipY = rig.off[0].y;
  return rig;
}
var MIXAMO_VRM = {
  Hips: "hips",
  Spine: "spine",
  Spine1: "chest",
  Spine2: "upperChest",
  Neck: "neck",
  Head: "head",
  LeftShoulder: "leftShoulder",
  LeftArm: "leftUpperArm",
  LeftForeArm: "leftLowerArm",
  LeftHand: "leftHand",
  RightShoulder: "rightShoulder",
  RightArm: "rightUpperArm",
  RightForeArm: "rightLowerArm",
  RightHand: "rightHand",
  LeftUpLeg: "leftUpperLeg",
  LeftLeg: "leftLowerLeg",
  LeftFoot: "leftFoot",
  LeftToeBase: "leftToes",
  RightUpLeg: "rightUpperLeg",
  RightLeg: "rightLowerLeg",
  RightFoot: "rightFoot",
  RightToeBase: "rightToes"
};
for (const side of ["Left", "Right"]) {
  const s = side.toLowerCase();
  for (const [m, v2] of [["Thumb", "Thumb"], ["Index", "Index"], ["Middle", "Middle"], ["Ring", "Ring"], ["Pinky", "Little"]]) {
    const parts = m === "Thumb" ? ["Metacarpal", "Proximal", "Distal"] : ["Proximal", "Intermediate", "Distal"];
    parts.forEach((p, i) => {
      MIXAMO_VRM[`${side}Hand${m}${i + 1}`] = `${s}${v2}${p}`;
    });
  }
}
function rigOfVrm(vrm, floorY = 0, soles = jointSoles) {
  const rig = emptyRig();
  const h = vrm.humanoid;
  const hips = h.getNormalizedBoneNode("hips");
  vrm.scene.updateMatrixWorld(true);
  const face = new THREE3.Matrix4().makeRotationY(vrm.meta?.metaVersion === "0" ? Math.PI : 0);
  const space = new THREE3.Matrix4().makeTranslation(0, -floorY, 0).multiply(face).multiply(vrm.scene.matrixWorld.clone().invert());
  const rel = space.clone().multiply(hips.parent.matrixWorld);
  const t2 = new THREE3.Vector3();
  const q2 = new THREE3.Quaternion();
  const sc = new THREE3.Vector3();
  rel.decompose(t2, q2, sc);
  rig.frame = { q: q2.clone(), qInv: q2.clone().invert(), t: t2.clone(), k: sc.x };
  const byNode = /* @__PURE__ */ new Map();
  for (const [name, bone] of Object.entries(MIXAMO_VRM)) {
    const node = h.getNormalizedBoneNode(bone);
    if (!node) continue;
    let p = node.parent;
    while (p && !byNode.has(p)) p = p.parent;
    const pj = p ? byNode.get(p) : -1;
    if (pj < 0 && name !== "Hips") continue;
    const j = rig.names.length;
    byNode.set(node, j);
    rig.ix.set(name, j);
    rig.names.push(name);
    rig.bones.push(node);
    rig.parent.push(pj);
    rig.restQ.push(pj < 0 ? rig.frame.q.clone() : new THREE3.Quaternion());
    const rest2 = h.normalizedRestPose[bone]?.position;
    const local = rest2 ? new THREE3.Vector3().fromArray(rest2) : node.position.clone();
    rig.off.push(pj >= 0 ? local.multiplyScalar(rig.frame.k) : new THREE3.Vector3());
    rig.G0.push(rig.frame.q.clone());
    rig.P0.push(pj < 0 ? new THREE3.Vector3() : rig.off[j].clone().applyQuaternion(rig.frame.q).add(rig.P0[pj]));
  }
  const rest = h.normalizedRestPose.hips?.position;
  const hp = (rest ? new THREE3.Vector3().fromArray(rest) : hips.position.clone()).applyMatrix4(rel);
  rig.hipY = hp.y;
  rig.off[0] = hp;
  linkKids(rig);
  rig.sole = soles(rig, space);
  return rig;
}
function jointSoles(rig) {
  const at = (j) => rig.P0[j].clone().add(rig.off[0]);
  const toJoint = (p, j) => p.sub(at(j)).applyQuaternion(rig.G0[j].clone().invert());
  const sole = /* @__PURE__ */ new Map();
  for (const [foot, toe] of [["LeftFoot", "LeftToeBase"], ["RightFoot", "RightToeBase"]]) {
    const f = rig.ix.get(foot);
    const t2 = rig.ix.get(toe);
    if (f === void 0) continue;
    const ankle = at(f);
    const ball = t2 !== void 0 ? at(t2) : null;
    const len = ball ? Math.hypot(ball.x - ankle.x, ball.z - ankle.z) : 0.1;
    sole.set(f, [toJoint(new THREE3.Vector3(ankle.x, 0, ankle.z - 0.25 * len), f)]);
    if (ball && t2 !== void 0) sole.set(t2, [toJoint(new THREE3.Vector3(ball.x, 0, ball.z), t2), toJoint(new THREE3.Vector3(ball.x, 0, ball.z + 0.4 * len), t2)]);
  }
  return sole;
}
function sampleSource(srcRoot, clip) {
  const rig = rigOfFbx(srcRoot);
  const J = rig.names.length;
  const tracks = /* @__PURE__ */ new Map();
  let times = null;
  let hipsTrack = null;
  for (const t2 of clip.tracks) {
    const dot = t2.name.lastIndexOf(".");
    const name = short(t2.name.slice(0, dot));
    const prop = t2.name.slice(dot + 1);
    if (prop === "quaternion") {
      tracks.set(name, t2);
      if (!times || t2.times.length > times.length) times = t2.times;
    } else if (prop === "position" && name === "Hips") hipsTrack = t2;
  }
  if (!times) times = hipsTrack?.times ?? new Float32Array([0]);
  const F = times.length;
  const D = new Float32Array(F * J * 4);
  const P = new Float32Array(F * J * 3);
  const interpolant = (t2) => t2 ? t2.createInterpolant() : null;
  const interp = rig.names.map((n) => interpolant(tracks.get(n)));
  const hipsI = interpolant(hipsTrack);
  const G = rig.names.map(() => new THREE3.Quaternion());
  const pos = rig.names.map(() => new THREE3.Vector3());
  const q2 = new THREE3.Quaternion();
  const inv0 = rig.G0.map((g) => g.clone().invert());
  for (let f = 0; f < F; f++) {
    const t2 = times[f];
    for (let j = 0; j < J; j++) {
      if (interp[j]) q2.fromArray(interp[j].evaluate(t2));
      else q2.copy(rig.restQ[j]);
      const p = rig.parent[j];
      if (p < 0) {
        G[j].copy(q2);
        if (hipsI) pos[j].fromArray(hipsI.evaluate(t2));
        else pos[j].copy(rig.off[j]);
      } else {
        G[j].multiplyQuaternions(G[p], q2);
        pos[j].copy(rig.off[j]).applyQuaternion(G[p]).add(pos[p]);
      }
      q2.multiplyQuaternions(G[j], inv0[j]).toArray(D, (f * J + j) * 4);
      pos[j].toArray(P, (f * J + j) * 3);
    }
  }
  return { rig, times, F, J, D, P, duration: clip.duration };
}
var aligned = (n) => !/Shoulder|Foot|Toe/.test(n) && /^(Left|Right)/.test(n) && (/(Arm|ForeArm|UpLeg|Leg)$/.test(n) || /Hand/.test(n));
function bind(src, tgt) {
  const a2 = new THREE3.Vector3();
  const c = new THREE3.Vector3();
  const map = [];
  const KG = [];
  tgt.names.forEach((name, j) => {
    const i = src.ix.get(name) ?? -1;
    map.push(i);
    const K = new THREE3.Quaternion();
    if (i >= 0 && aligned(name)) {
      const kid = /Hand$/.test(name) ? name + "Middle1" : src.kid[i] >= 0 ? src.names[src.kid[i]] : null;
      if (kid && tgt.ix.has(kid) && src.ix.has(kid)) {
        a2.subVectors(tgt.P0[tgt.ix.get(kid)], tgt.P0[j]).normalize();
        c.subVectors(src.P0[src.ix.get(kid)], src.P0[i]).normalize();
        K.setFromUnitVectors(a2, c);
      }
    }
    KG.push(K.multiply(tgt.G0[j]));
  });
  const len = (r2, n) => r2.off[r2.ix.get(n)].length();
  const opt = (r2, n) => r2.ix.get(n) ?? -1;
  const s = tgt.hipY / src.hipY;
  const r = (len(tgt, "LeftLeg") + len(tgt, "LeftFoot")) / (len(src, "LeftLeg") + len(src, "LeftFoot"));
  const legs = LEGS.map(([up, knee, foot]) => {
    const side = foot.replace("Foot", "");
    const iFoot = tgt.ix.get(foot);
    const iToe = opt(tgt, side + "ToeBase");
    const soleFoot = tgt.sole?.get(iFoot) ?? [];
    const soleToe = iToe >= 0 && tgt.sole?.get(iToe) || [];
    const ys = [...soleFoot.map((p) => tgt.P0[iFoot].y + p.clone().applyQuaternion(tgt.G0[iFoot]).y), ...soleToe.map((p) => tgt.P0[iToe].y + p.clone().applyQuaternion(tgt.G0[iToe]).y)];
    const soleY = ys.length ? tgt.hipY + Math.min(...ys) : 0;
    return {
      soleFoot,
      soleToe,
      soleY,
      up: tgt.ix.get(up),
      knee: tgt.ix.get(knee),
      foot: iFoot,
      sUp: src.ix.get(up),
      sFoot: src.ix.get(foot),
      // ankle height above the sole, ours less the source's scaled one
      v: new THREE3.Vector3(0, tgt.hipY + tgt.P0[iFoot].y - soleY - s * (src.hipY + src.P0[src.ix.get(foot)].y), 0),
      // the stance, across: our T-pose ankle's sideways offset less the source's scaled one, carried with the source hips' turn
      wide: new THREE3.Vector3(tgt.P0[iFoot].x - s * src.P0[src.ix.get(foot)].x, 0, 0),
      unrest: tgt.G0[tgt.ix.get(up)].clone().invert(),
      // thigh's T-pose orientation, undone
      l1: len(tgt, knee),
      l2: len(tgt, foot),
      toe: iToe,
      toeEnd: opt(tgt, side + "Toe_End"),
      sToe: opt(src, side + "ToeBase")
    };
  });
  const arms = ARMS.filter((arm) => arm.every((n) => tgt.ix.has(n) && src.ix.has(n))).map(([arm, fore, hand]) => {
    const h = tgt.ix.get(hand);
    return {
      arm: tgt.ix.get(arm),
      fore: tgt.ix.get(fore),
      hand: h,
      sHand: src.ix.get(hand),
      l1: len(tgt, fore),
      l2: len(tgt, hand),
      // every finger joint of this hand
      tips: tgt.names.map((_, j) => j).filter((j) => {
        for (let p = tgt.parent[j]; p >= 0; p = tgt.parent[p]) if (p === h) return true;
        return false;
      })
    };
  });
  const head = HEAD.filter((n) => tgt.ix.has(n)).map((n) => tgt.ix.get(n));
  return { map, KG, s, r, legs, arms, head };
}
var _n = new THREE3.Vector3();
var _bend = new THREE3.Vector3();
var _k1 = new THREE3.Vector3();
var _f1 = new THREE3.Vector3();
var _d1 = new THREE3.Vector3();
var _d2 = new THREE3.Vector3();
var _arc = new THREE3.Quaternion();
var _p = new THREE3.Vector3();
function solve2(W, up, mid, a0, k0, f0, goal, l1, l2, pref) {
  _n.subVectors(goal, a0);
  const d = Math.min(Math.max(_n.length(), 1e-6), (l1 + l2) * 0.9999);
  _n.normalize();
  _bend.subVectors(k0, a0);
  _bend.addScaledVector(_n, -_bend.dot(_n));
  if (pref) {
    const w = smooth(_bend.length() / l1, 0.03, 0.2);
    _p.copy(pref).addScaledVector(_n, -pref.dot(_n)).normalize();
    _bend.normalize().multiplyScalar(w).addScaledVector(_p, 1 - w);
  }
  if (_bend.lengthSq() < 1e-8) {
    _bend.subVectors(a0, f0);
    _bend.addScaledVector(_n, -_bend.dot(_n));
  }
  _bend.normalize();
  const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(l1 * l1 - x * x, 0));
  _k1.copy(a0).addScaledVector(_n, x).addScaledVector(_bend, h);
  _f1.copy(a0).addScaledVector(_n, d);
  _d1.subVectors(k0, a0).normalize();
  _d2.subVectors(_k1, a0).normalize();
  W[up].premultiply(_arc.setFromUnitVectors(_d1, _d2));
  _d1.subVectors(f0, k0).normalize();
  _d2.subVectors(_f1, _k1).normalize();
  W[mid].premultiply(_arc.setFromUnitVectors(_d1, _d2));
}
var HAND_NEAR = 14;
var HAND_FAR = 40;
var TOE_NEAR = 8;
var TOE_FAR = 22;
var FOOT_NEAR = 16;
var FOOT_FAR = 45;
var LIFT_BLUR = 6;
function retarget(S, tgt, b, opts = {}) {
  const floor = !!opts.floor;
  const { F, J, D, P } = S;
  const N = tgt.names.length;
  const quat = tgt.names.map((_, j) => b.map[j] >= 0 ? new Float32Array(F * 4) : null);
  const hips = new Float32Array(F * 3);
  const W = tgt.names.map(() => new THREE3.Quaternion());
  const prev = tgt.names.map(() => new THREE3.Quaternion());
  const Dq = new THREE3.Quaternion();
  const q2 = new THREE3.Quaternion();
  const V2 = () => new THREE3.Vector3();
  const H = V2(), t2 = V2(), sp = V2(), su = V2(), a0 = V2(), k0 = V2(), f0 = V2(), est = V2();
  const tgtFoot = [V2(), V2()];
  const pos = tgt.names.map(V2);
  const handW = [0, 0];
  const handY = [0, 0];
  const srcP = (f, i, out) => out.fromArray(P, (f * J + i) * 3);
  const srcD = (f, i) => Dq.fromArray(D, (f * J + i) * 4);
  const pose = (f, joints) => {
    for (let j = 0; j < N; j++) {
      const i = b.map[j];
      if (i >= 0) W[j].multiplyQuaternions(srcD(f, i), b.KG[j]);
      else if (tgt.parent[j] >= 0) W[j].multiplyQuaternions(W[tgt.parent[j]], tgt.restQ[j]);
      else W[j].copy(tgt.restQ[j]);
    }
    b.legs.forEach((L, k) => {
      srcP(f, L.sFoot, tgtFoot[k]).multiplyScalar(b.s).add(t2.copy(L.v).applyQuaternion(srcD(f, L.sFoot)));
      if (b.map[0] >= 0) tgtFoot[k].add(t2.copy(L.wide).applyQuaternion(srcD(f, b.map[0])));
    });
    est.set(0, 0, 0);
    b.legs.forEach((L, k) => {
      srcP(f, L.sFoot, sp);
      srcP(f, L.sUp, su);
      est.add(tgtFoot[k]).addScaledVector(sp.sub(su), -b.r).sub(t2.copy(tgt.off[L.up]).applyQuaternion(W[0]));
    });
    H.copy(est).multiplyScalar(0.5);
    if (joints)
      for (let j = 0; j < N; j++) {
        const p = tgt.parent[j];
        if (p < 0) pos[j].copy(H);
        else pos[j].copy(tgt.off[j]).applyQuaternion(W[p]).add(pos[p]);
      }
  };
  let lift = null;
  if (floor) {
    const raw = new Float32Array(F);
    lift = new Float32Array(F);
    const headUp = new Float32Array(F);
    for (let f = 0; f < F; f++) {
      pose(f, true);
      let sw = 0, swd = 0, wmax = 0;
      for (const A2 of b.arms) {
        const hs = P[(f * J + A2.sHand) * 3 + 1];
        const w = 1 - smooth(hs, HAND_NEAR, HAND_FAR);
        sw += w;
        swd += w * (b.s * hs - pos[A2.hand].y);
        wmax = Math.max(wmax, w);
      }
      raw[f] = sw > 1e-6 ? wmax * swd / sw : 0;
      headUp[f] = -1e9;
      for (const j of b.head) headUp[f] = Math.max(headUp[f], -pos[j].y);
    }
    for (let pass = 0; pass < 2; pass++) {
      const from = pass ? lift : raw;
      const to = pass ? raw : lift;
      for (let f = 0; f < F; f++) {
        let a2 = 0, c = 0;
        for (let g = Math.max(0, f - LIFT_BLUR); g <= Math.min(F - 1, f + LIFT_BLUR); g++) {
          a2 += from[g];
          c++;
        }
        to[f] = a2 / c;
      }
    }
    for (let f = 1; f < F; f++) headUp[f] = Math.max(headUp[f], headUp[f - 1] - 1.5 * b.s);
    for (let f = F - 2; f >= 0; f--) headUp[f] = Math.max(headUp[f], headUp[f + 1] - 1.5 * b.s);
    for (let f = 0; f < F; f++) lift[f] = Math.max(raw[f], headUp[f]);
  }
  for (let f = 0; f < F; f++) {
    pose(f, floor);
    if (lift) {
      H.y += lift[f];
      for (let j = 0; j < N; j++) pos[j].y += lift[f];
      b.legs.forEach((L, k) => {
        tgtFoot[k].y += lift[f] * smooth(P[(f * J + L.sFoot) * 3 + 1], FOOT_NEAR, FOOT_FAR);
      });
      b.arms.forEach((A2, k) => {
        const hs = P[(f * J + A2.sHand) * 3 + 1];
        handW[k] = 1 - smooth(hs, HAND_NEAR, HAND_FAR);
        handY[k] = b.s * hs;
      });
      b.legs.forEach((L, k) => {
        if (L.toe < 0 || L.sToe < 0) return;
        t2.copy(tgt.off[L.toe]).applyQuaternion(W[L.foot]).add(tgtFoot[k]);
        const hs = P[(f * J + L.sToe) * 3 + 1];
        let need = Math.max(b.s * hs - t2.y, 0) * (1 - smooth(hs, TOE_NEAR, TOE_FAR));
        need = Math.max(need, -t2.y);
        if (L.toeEnd >= 0) {
          sp.copy(tgt.off[L.toeEnd]).applyQuaternion(W[L.toe]).add(t2);
          need = Math.max(need, -sp.y);
        }
        if (need > 0) tgtFoot[k].y += need;
        if (tgtFoot[k].y < 0) tgtFoot[k].y = 0;
      });
      b.legs.forEach((L, k) => {
        let need = 0;
        for (const p of L.soleFoot) need = Math.max(need, -sp.copy(p).applyQuaternion(W[L.foot]).add(tgtFoot[k]).y);
        if (L.toe >= 0) {
          t2.copy(tgt.off[L.toe]).applyQuaternion(W[L.foot]).add(tgtFoot[k]);
          for (const p of L.soleToe) need = Math.max(need, -sp.copy(p).applyQuaternion(W[L.toe]).add(t2).y);
        }
        tgtFoot[k].y += need;
      });
    }
    b.legs.forEach((L, k) => {
      a0.copy(tgt.off[L.up]).applyQuaternion(W[0]).add(H);
      k0.copy(tgt.off[L.knee]).applyQuaternion(W[L.up]).add(a0);
      f0.copy(tgt.off[L.foot]).applyQuaternion(W[L.knee]).add(k0);
      t2.set(0, 0, 1).applyQuaternion(L.unrest).applyQuaternion(W[L.up]);
      solve2(W, L.up, L.knee, a0, k0, f0, tgtFoot[k], L.l1, L.l2, t2);
    });
    if (lift)
      b.arms.forEach((A2, k) => {
        let low = 0;
        for (const j of A2.tips) low = Math.min(low, pos[j].y - pos[A2.hand].y);
        const y = pos[A2.hand].y;
        const want = Math.max(y + handW[k] * (handY[k] - y), -low);
        if (Math.abs(want - y) < 1e-3) return;
        t2.copy(pos[A2.hand]);
        t2.y = want;
        solve2(W, A2.arm, A2.fore, pos[A2.arm], pos[A2.fore], pos[A2.hand], t2, A2.l1, A2.l2);
      });
    for (let j = 0; j < N; j++) {
      if (!quat[j]) continue;
      const p = tgt.parent[j];
      if (p < 0) {
        q2.copy(W[j]);
        if (tgt.frame) q2.premultiply(tgt.frame.qInv);
      } else q2.copy(W[p]).invert().multiply(W[j]);
      if (f > 0 && q2.dot(prev[j]) < 0) q2.set(-q2.x, -q2.y, -q2.z, -q2.w);
      prev[j].copy(q2);
      q2.toArray(quat[j], f * 4);
    }
    if (tgt.frame) H.sub(tgt.frame.t).applyQuaternion(tgt.frame.qInv).divideScalar(tgt.frame.k);
    H.toArray(hips, f * 3);
  }
  return { quat, hips };
}
function toClip(name, S, tgt, out) {
  const tracks = [new THREE3.VectorKeyframeTrack(tgt.bones[0].name + ".position", S.times, out.hips)];
  out.quat.forEach((v2, j) => {
    if (v2) tracks.push(new THREE3.QuaternionKeyframeTrack(tgt.bones[j].name + ".quaternion", S.times, v2));
  });
  return new THREE3.AnimationClip(name, S.duration, tracks);
}

// ../../.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/795f0d1e-1265-4559-9e5c-e05d8ca6d398/scratch/three_gvrm_build/src/mixamo.ts
async function mixamoClip(source, vrm, { floorY = 0, floor = true } = {}) {
  const fbx = typeof source === "string" ? await new FBXLoader().loadAsync(source) : source instanceof ArrayBuffer ? new FBXLoader().parse(source, "") : source;
  const clip = THREE4.AnimationClip.findByName(fbx.animations, "mixamo.com") ?? fbx.animations[0];
  if (!clip) throw new Error("gvrm: the FBX has no animation");
  const target = rigOfVrm(vrm, floorY), motion = sampleSource(fbx, clip);
  return toClip("vrmAnimation", motion, target, retarget(motion, target, bind(motion.rig, target), { floor }));
}

// ../../.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/795f0d1e-1265-4559-9e5c-e05d8ca6d398/scratch/three_gvrm_build/src/relight.ts
import * as THREE5 from "three";
import { dyno } from "@sparkjsdev/spark";
var Relight = class {
  /** `normals`: normalTexture()'s */
  constructor(mesh, normals) {
    this.mesh = mesh;
    const inputs = { on: this.on, normals: dyno.dynoSampler2D(normals.texture), width: dyno.dynoInt(normals.width), mean: this.mean, amount: this.amount, exposure: this.exposure, tint: this.tint, sh0: this.sh[0], sh1: this.sh[1], sh2: this.sh[2], sh3: this.sh[3], sh4: this.sh[4], sh5: this.sh[5], sh6: this.sh[6], sh7: this.sh[7], sh8: this.sh[8] };
    mesh.worldModifier = dyno.dynoBlock({ gsplat: dyno.Gsplat }, { gsplat: dyno.Gsplat }, ({ gsplat }) => {
      if (!gsplat) throw new Error("no gsplat");
      const lit = new dyno.Dyno({
        inTypes: { gsplat: dyno.Gsplat, on: "int", normals: "sampler2D", width: "int", mean: "float", amount: "float", exposure: "float", tint: "float", sh0: "vec3", sh1: "vec3", sh2: "vec3", sh3: "vec3", sh4: "vec3", sh5: "vec3", sh6: "vec3", sh7: "vec3", sh8: "vec3" },
        outTypes: { gsplat: dyno.Gsplat },
        inputs: { gsplat, ...inputs },
        statements: ({ inputs: i, outputs: o }) => dyno.unindentLines(`
          ${o.gsplat} = ${i.gsplat};
          if (isGsplatActive(${o.gsplat}.flags) && ${i.on} != 0) {
            int index = ${o.gsplat}.index;
            vec3 n = normalize(quatVec(${o.gsplat}.quaternion, texelFetch(${i.normals}, ivec2(index % ${i.width}, index / ${i.width}), 0).xyz));
            vec3 light = ${i.sh0} + ${i.sh1} * n.y + ${i.sh2} * n.z + ${i.sh3} * n.x
                + ${i.sh4} * (n.x * n.y) + ${i.sh5} * (n.y * n.z) + ${i.sh6} * (3.0 * n.z * n.z - 1.0)
                + ${i.sh7} * (n.x * n.z) + ${i.sh8} * (n.x * n.x - n.y * n.y);
            light = max(light, vec3(0.0)) / max(${i.mean}, 1e-6);
            light = mix(vec3(dot(light, vec3(0.2126, 0.7152, 0.0722))), light, ${i.tint});
            ${o.gsplat}.rgba.rgb *= mix(vec3(1.0), ${i.exposure} * light, ${i.amount});
          }
        `)
      });
      return { gsplat: lit.outputs.gsplat };
    });
    mesh.updateGenerator();
  }
  mesh;
  amount = dyno.dynoFloat(0.5);
  exposure = dyno.dynoFloat(1);
  tint = dyno.dynoFloat(0.35);
  on = dyno.dynoInt(0);
  mean = dyno.dynoFloat(1);
  sh = Array.from({ length: 9 }, () => dyno.dynoVec3(new THREE5.Vector3()));
  setEnvironment({ coeffs, mean }) {
    coeffs.forEach((c, k) => this.sh[k].value = c.clone());
    this.mean.value = mean;
    this.mesh.updateVersion();
  }
  setMode(mode) {
    this.on.value = mode === "env" ? 1 : 0;
    this.mesh.updateVersion();
  }
};

// ../../.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/795f0d1e-1265-4559-9e5c-e05d8ca6d398/scratch/three_gvrm_build/src/skinning.ts
import * as THREE6 from "three";
import { dyno as dyno2, SplatSkinning, SplatSkinningMode } from "@sparkjsdev/spark";
function attachSkinning(splatMesh, bones, top4, mode = SplatSkinningMode.DUAL_QUATERNION) {
  if (bones.length > 256) throw new Error(`too many bones for SplatSkinning: ${bones.length}`);
  const numSplats = splatMesh.numSplats || top4.n;
  if (numSplats !== top4.n) throw new Error(`attachSkinning: ${top4.n} weights for ${numSplats} splats`);
  const skinning = new SplatSkinning({ mesh: splatMesh, numSplats, numBones: bones.length, mode });
  splatMesh.updateMatrixWorld(true);
  const splatInv = splatMesh.matrixWorld.clone().invert();
  const identityQ = new THREE6.Quaternion();
  const zero = new THREE6.Vector3();
  const m = new THREE6.Matrix4();
  const boneRestInv = [];
  for (let i = 0; i < bones.length; i++) {
    skinning.setRestQuatPos(i, identityQ, zero);
    m.multiplyMatrices(splatInv, bones[i].matrixWorld);
    boneRestInv.push(m.clone().invert());
  }
  const idx4 = new THREE6.Vector4();
  const w4 = new THREE6.Vector4();
  for (let i = 0; i < top4.n; i++) {
    idx4.set(top4.idx[i * 4], top4.idx[i * 4 + 1], top4.idx[i * 4 + 2], top4.idx[i * 4 + 3]);
    w4.set(top4.w[i * 4], top4.w[i * 4 + 1], top4.w[i * 4 + 2], top4.w[i * 4 + 3]);
    skinning.setSplatBones(i, idx4, w4);
  }
  skinning.skinTexture.needsUpdate = true;
  splatMesh.skinning = skinning;
  const skinned = { skinning, bones, splatInv, boneRestInv, turnSh: mode === SplatSkinningMode.DUAL_QUATERNION };
  turnSh(splatMesh, skinned);
  splatMesh.updateGenerator();
  return skinned;
}
function turnSh(splatMesh, skinned) {
  const source = splatMesh.packedSplats;
  if (!source) return;
  const fetch2 = source.fetchSplat.bind(source);
  source.fetchSplat = ({ index, viewOrigin }) => {
    if (!viewOrigin || !skinned.turnSh || !source.hasRgbDir()) return fetch2({ index, viewOrigin });
    const still = dyno2.combineGsplat({ flags: dyno2.dynoConst("uint", 1), index });
    const { center, quaternion } = dyno2.splitGsplat(skinned.skinning.modify(still)).outputs;
    const back = new dyno2.Dyno({
      inTypes: { origin: "vec3", t: "vec3", q: "vec4" },
      outTypes: { origin: "vec3" },
      inputs: { origin: viewOrigin, t: center, q: quaternion },
      statements: ({ inputs: i, outputs: o }) => [`${o.origin} = quatVec(vec4(-${i.q}.xyz, ${i.q}.w), ${i.origin} - ${i.t});`]
    });
    return fetch2({ index, viewOrigin: back.outputs.origin });
  };
}
var bq = new THREE6.Quaternion();
var bp = new THREE6.Vector3();
var bs = new THREE6.Vector3();
var bm = new THREE6.Matrix4();
var BONE_TEX_UNIT = 15;
function updateSkinning(renderer, sk, bones, splatInv, boneRestInv) {
  for (let i = 0; i < bones.length; i++) {
    bm.multiplyMatrices(splatInv, bones[i].matrixWorld).multiply(boneRestInv[i]).decompose(bp, bq, bs);
    sk.setBoneQuatPos(i, bq, bp);
  }
  const gl = renderer.getContext();
  const props = renderer.properties.get(sk.boneTexture);
  if (!props.__webglTexture) {
    renderer.initTexture(sk.boneTexture);
    sk.mesh.needsUpdate = true;
    return;
  }
  renderer.state.bindTexture(gl.TEXTURE_2D, props.__webglTexture, gl.TEXTURE0 + BONE_TEX_UNIT);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 4, sk.numBones, gl.RGBA, gl.FLOAT, sk.boneData);
  renderer.state.unbindTexture();
  sk.mesh.needsUpdate = true;
}

// ../../.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/795f0d1e-1265-4559-9e5c-e05d8ca6d398/scratch/three_gvrm_build/src/untwist.ts
import * as THREE7 from "three";
var PAIRS = [
  ["leftUpperArm", "leftLowerArm"],
  ["rightUpperArm", "rightLowerArm"]
];
function sample(track, times) {
  const size = track.getValueSize();
  const same = track.times.length === times.length && Array.prototype.every.call(times, (t2, i) => t2 === track.times[i]);
  if (same) return Float32Array.from(track.values);
  const interp = track.createInterpolant(new Float32Array(size));
  const out = new Float32Array(times.length * size);
  for (let i = 0; i < times.length; i++) out.set(interp.evaluate(times[i]), i * size);
  return out;
}
function untwistArms(clip, vrm, captured) {
  const h = vrm.humanoid;
  const tracks = clip.tracks.slice();
  const find = (bone) => {
    const node = h.getNormalizedBoneNode(bone);
    return node ? tracks.findIndex((t2) => t2.name === `${node.name}.quaternion`) : -1;
  };
  const q2 = new THREE7.Quaternion();
  const m = new THREE7.Quaternion();
  const swing = new THREE7.Quaternion();
  const twist2 = new THREE7.Quaternion();
  const lower = new THREE7.Quaternion();
  const a1 = new THREE7.Vector3();
  for (const [upper, child] of PAIRS) {
    const iu = find(upper);
    const node = h.getNormalizedBoneNode(child);
    const offset = h.normalizedRestPose[child]?.position;
    if (iu < 0 || !node || !offset) continue;
    const cap = captured?.get(upper) ?? new THREE7.Quaternion();
    const capInv = cap.clone().invert();
    const capChild = captured?.get(child) ?? new THREE7.Quaternion();
    const axis = new THREE7.Vector3().fromArray(offset).normalize();
    const a0 = axis.clone().applyQuaternion(cap);
    const tu = tracks[iu];
    const times = tu.times;
    const U = Float32Array.from(tu.values);
    let il = find(child);
    const L = il >= 0 ? sample(tracks[il], times) : Float32Array.from({ length: times.length * 4 }, (_, i) => capChild.toArray()[i % 4]);
    for (let i = 0; i < times.length; i++) {
      q2.fromArray(U, i * 4);
      m.copy(q2).multiply(capInv);
      a1.copy(a0).applyQuaternion(m);
      if (a0.dot(a1) < -0.99) continue;
      swing.setFromUnitVectors(a0, a1);
      q2.copy(swing).multiply(cap);
      twist2.copy(q2).invert().multiply(m.multiply(cap));
      q2.toArray(U, i * 4);
      lower.fromArray(L, i * 4).premultiply(twist2).normalize();
      if (i > 0 && lower.x * L[i * 4 - 4] + lower.y * L[i * 4 - 3] + lower.z * L[i * 4 - 2] + lower.w * L[i * 4 - 1] < 0) lower.set(-lower.x, -lower.y, -lower.z, -lower.w);
      lower.toArray(L, i * 4);
      if (i > 0 && U[i * 4] * U[i * 4 - 4] + U[i * 4 + 1] * U[i * 4 - 3] + U[i * 4 + 2] * U[i * 4 - 2] + U[i * 4 + 3] * U[i * 4 - 1] < 0) for (let k = 0; k < 4; k++) U[i * 4 + k] = -U[i * 4 + k];
    }
    tracks[iu] = new THREE7.QuaternionKeyframeTrack(tu.name, Array.from(times), Array.from(U));
    const lt = new THREE7.QuaternionKeyframeTrack(`${node.name}.quaternion`, Array.from(times), Array.from(L));
    if (il >= 0) tracks[il] = lt;
    else il = tracks.length, tracks.push(lt);
  }
  return new THREE7.AnimationClip(clip.name, clip.duration, tracks);
}

// ../../.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/795f0d1e-1265-4559-9e5c-e05d8ca6d398/scratch/three_gvrm_build/src/vrma.ts
import * as THREE8 from "three";
var isVrma = (source) => typeof source === "string" ? /\.vrma([?#]|$)/i.test(source) : source instanceof ArrayBuffer && isGvrm3(new Uint8Array(source));
async function vrmaClip(source, vrm) {
  const { json, bin } = readGlb(new Uint8Array(typeof source === "string" ? await (await fetch(source)).arrayBuffer() : source));
  const nodes = json.nodes.map((n) => {
    const o = new THREE8.Object3D();
    if (n.matrix) o.applyMatrix4(new THREE8.Matrix4().fromArray(n.matrix));
    if (n.translation) o.position.fromArray(n.translation);
    if (n.rotation) o.quaternion.fromArray(n.rotation);
    if (n.scale) o.scale.fromArray(n.scale);
    return o;
  });
  json.nodes.forEach((n, i) => n.children?.forEach((c) => nodes[i].add(nodes[c])));
  const bones = new Map(Object.entries(json.extensions.VRMC_vrm_animation.humanoid.humanBones).map(([bone, { node }]) => [node, bone]));
  const numbers = (i) => {
    const a2 = json.accessors[i], at = bin.byteOffset + (json.bufferViews[a2.bufferView].byteOffset ?? 0) + (a2.byteOffset ?? 0);
    return new Float32Array(bin.buffer.slice(at, at + a2.count * 4 * { SCALAR: 1, VEC3: 3, VEC4: 4 }[a2.type]));
  };
  const turned = vrm.meta.metaVersion === "0", { channels, samplers } = json.animations[0], tracks = [];
  for (const { sampler, target } of channels) {
    const bone = bones.get(target.node), name = bone && vrm.humanoid.getNormalizedBoneNode(bone)?.name;
    if (!name) continue;
    const node = nodes[target.node], times = numbers(samplers[sampler].input), values = numbers(samplers[sampler].output), world = node.getWorldPosition(new THREE8.Vector3());
    if (target.path === "rotation") {
      const parent = node.parent?.getWorldQuaternion(new THREE8.Quaternion()) ?? new THREE8.Quaternion(), inverse = node.getWorldQuaternion(new THREE8.Quaternion()).invert(), q2 = new THREE8.Quaternion();
      for (let k = 0; k < values.length; k += 4) q2.fromArray(values, k).premultiply(parent).multiply(inverse).toArray(values, k);
      if (turned) for (let k = 0; k < values.length; k += 2) values[k] *= -1;
      tracks.push(new THREE8.QuaternionKeyframeTrack(`${name}.quaternion`, times, values));
    } else if (target.path === "translation" && bone === "hips") {
      const v2 = new THREE8.Vector3(), scale2 = vrm.humanoid.normalizedRestPose.hips.position[1] / world.y;
      for (let k = 0; k < values.length; k += 3) {
        v2.fromArray(values, k);
        if (node.parent) v2.applyMatrix4(node.parent.matrixWorld);
        v2.multiplyScalar(scale2).toArray(values, k);
        if (turned) {
          values[k] *= -1;
          values[k + 2] *= -1;
        }
      }
      tracks.push(new THREE8.VectorKeyframeTrack(`${name}.position`, times, values));
    }
  }
  return new THREE8.AnimationClip("vrmAnimation", -1, tracks);
}

// ../../.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/795f0d1e-1265-4559-9e5c-e05d8ca6d398/scratch/three_gvrm_build/src/gvrm.ts
var GVRM = class {
  /** add this to your scene; move, turn and scale it freely */
  scene = new THREE9.Group();
  splats;
  /** the skeleton: pose it by hand through `vrm.humanoid` */
  vrm;
  mixer;
  manifest;
  /** per splat its four bones (indices into `skinned.bones`) and weights */
  rig;
  rigRaw;
  /** the bones that move the splats, the helpers last; `boneRestInv`: the inverses of their bind matrices, in the splats' frame */
  skinned;
  helpers;
  /** the soles' height in the VRM's own space: where retargeted clips put the feet */
  floorY;
  /** move the upper arms' twist in Mixamo clips to the forearms, so that sleeves do not roll (set before the first clip) */
  untwistClips = true;
  /** the bind pose, as the normalized bones' rotations */
  bindPose = /* @__PURE__ */ new Map();
  storedNormals;
  relighting;
  lighting = { amount: 0.5, exposure: 1, tint: 0.35 };
  parts = [];
  clips = /* @__PURE__ */ new Map();
  sourceIds = /* @__PURE__ */ new Map();
  action;
  cut = false;
  request = 0;
  constructor(parts) {
    this.manifest = parts.manifest;
    this.vrm = parts.vrm;
    this.splats = parts.splats;
    this.skinned = parts.skinned;
    this.rig = parts.rig;
    this.rigRaw = parts.rigRaw;
    this.storedNormals = parts.normals;
    this.helpers = parts.helpers;
    this.mixer = new THREE9.AnimationMixer(parts.vrm.scene);
    this.scene.name = "GVRM";
    this.scene.add(parts.splats, parts.vrm.scene);
    const { scale: scale2, floorY } = { scale: 1, floorY: 0, ...parts.manifest.body };
    if (scale2 > 0) this.scene.scale.setScalar(scale2);
    this.floorY = floorY;
    for (const name of Object.keys(parts.vrm.humanoid.humanBones)) {
      const node = parts.vrm.humanoid.getNormalizedBoneNode(name);
      if (node) this.bindPose.set(name, node.quaternion.clone());
    }
  }
  get splatCount() {
    return this.manifest.splats.count;
  }
  /** the spherical harmonics' degree to draw, 0..3 */
  get shDegree() {
    return this.splats.maxSh;
  }
  set shDegree(degree) {
    this.splats.maxSh = degree;
    this.splats.updateGenerator();
  }
  /** turn the view-dependent colour with the body (default); false: leave it as in the bind pose, as Spark does */
  get turnSh() {
    return this.skinned.turnSh;
  }
  set turnSh(on) {
    this.skinned.turnSh = on;
    this.splats.updateGenerator();
  }
  /** have `part` updated with the avatar every frame and disposed of with it, in the order added */
  add(part) {
    this.parts.push(part);
    return part;
  }
  /** the clip `source` gives for this avatar, not played (for `mixer`); made once per source and options */
  retargetClip(source, options = {}) {
    const key = this.clipKey(source, options);
    let clip = this.clips.get(key);
    if (!clip) {
      clip = this.makeClip(source, options);
      clip.catch(() => this.clips.delete(key));
      this.clips.set(key, clip);
    }
    return clip;
  }
  clipKey(source, options) {
    if (typeof source !== "string" && !this.sourceIds.has(source)) this.sourceIds.set(source, this.sourceIds.size);
    return JSON.stringify([typeof source === "string" ? source : this.sourceIds.get(source), options.floor ?? true, this.untwistClips]);
  }
  async makeClip(source, options) {
    if (source instanceof THREE9.AnimationClip) return source;
    if (isVrma(source)) return vrmaClip(source, this.vrm);
    const clip = typeof source === "function" ? source(this.vrm, this.floorY, this.bindPose) : await mixamoClip(source, this.vrm, { floorY: this.floorY, floor: options.floor });
    return this.untwistClips ? untwistArms(clip, this.vrm, this.bindPose) : clip;
  }
  async playAnimation(source, options = {}) {
    const request = ++this.request, clip = await this.retargetClip(source, options);
    if (request !== this.request) return this.action;
    const still = typeof source === "function", fade = options.fade ?? (still || this.cut ? 0 : 0.3), next = this.mixer.clipAction(clip);
    if (options.loop !== void 0) next.setLoop(options.loop, Number.POSITIVE_INFINITY);
    if (this.action && this.action !== next) this.action.fadeOut(fade);
    next.reset().setEffectiveWeight(1);
    if (fade > 0) next.fadeIn(fade);
    this.action = next.play();
    this.cut = still;
    return next;
  }
  /** stop, and stand in the bind pose */
  stopAnimation() {
    this.request++;
    this.action?.stop();
    this.action = void 0;
    this.resetPose();
  }
  /** every bone back to the bind pose */
  resetPose() {
    const { humanoid } = this.vrm;
    humanoid.resetNormalizedPose();
    for (const [name, q2] of this.bindPose) humanoid.getNormalizedBoneNode(name)?.quaternion.copy(q2);
    humanoid.update();
  }
  /** one bone turned by x, y, z degrees from the bind pose */
  setBoneRotation(bone, x, y, z) {
    const node = this.vrm.humanoid.getNormalizedBoneNode(bone), bind2 = this.bindPose.get(bone);
    if (!node || !bind2) return;
    node.quaternion.copy(bind2).multiply(new THREE9.Quaternion().setFromEuler(new THREE9.Euler(...[x, y, z].map(THREE9.MathUtils.degToRad))));
    this.vrm.humanoid.update();
  }
  setLighting(envOrOptions, options = {}) {
    const env = envOrOptions && "coeffs" in envOrOptions ? envOrOptions : void 0;
    if (envOrOptions && !env) options = envOrOptions;
    for (const k of ["amount", "exposure", "tint"]) if (options[k] !== void 0) this.lighting[k] = options[k];
    if (envOrOptions === null) {
      this.relighting?.setMode("off");
      return;
    }
    if (env) this.relighting ??= this.makeRelighting();
    if (!this.relighting) return;
    for (const k of ["amount", "exposure", "tint"]) this.relighting[k].value = this.lighting[k];
    if (!env) return;
    this.relighting.setEnvironment(env);
    this.relighting.setMode("env");
  }
  /** per-splat normals (n x 3), in the splats' frame and the bind pose */
  normals() {
    if (!this.storedNormals) throw new Error("gvrm: the file has no normals to relight it by");
    return this.storedNormals;
  }
  makeRelighting() {
    const normals = normalTexture(this.normals(), this.splats);
    this.add({ dispose: () => normals.texture.dispose() });
    return new Relight(this.splats, normals);
  }
  /** once a frame, before rendering; `delta` in seconds */
  update(delta, renderer) {
    this.animate(delta);
    this.scene.updateMatrixWorld(true);
    const { skinned, splats } = this;
    skinned.splatInv.copy(splats.matrixWorld).invert();
    this.helpers?.update(splats.matrixWorld, skinned.splatInv, skinned.bones, skinned.boneRestInv);
    for (const part of this.parts) part.update?.(delta, renderer);
    updateSkinning(renderer, skinned.skinning, skinned.bones, skinned.splatInv, skinned.boneRestInv);
  }
  /** the skeleton's pose for this frame */
  animate(delta) {
    this.mixer.update(delta);
    this.vrm.update(delta);
  }
  /** free the GPU resources; the avatar is not to be used afterwards */
  dispose() {
    this.mixer.stopAllAction();
    for (const part of this.parts) part.dispose?.();
    this.scene.removeFromParent();
    this.splats.dispose();
    this.vrm.scene.traverse((o) => {
      const { geometry, material } = o;
      geometry?.dispose();
      for (const m of [material].flat()) m?.dispose();
    });
  }
};

// ../../.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/795f0d1e-1265-4559-9e5c-e05d8ca6d398/scratch/three_gvrm_build/src/helperBones.ts
import * as THREE10 from "three";
var A = new THREE10.Matrix4();
var B = new THREE10.Matrix4();
var one = new THREE10.Vector3(1, 1, 1);
var scale = new THREE10.Vector3();
var parentT = new THREE10.Vector3();
var parentQ = new THREE10.Quaternion();
var t = new THREE10.Vector3();
var q = new THREE10.Quaternion();
var twist = new THREE10.Quaternion();
var turn = new THREE10.Vector3();
var v = new THREE10.Vector3();
var a = new THREE10.Vector3();
function swingVector(q2, d, out) {
  if (q2.w < 0) q2.set(-q2.x, -q2.y, -q2.z, -q2.w);
  const p = q2.x * d.x + q2.y * d.y + q2.z * d.z;
  q2.multiply(twist.set(d.x * p, d.y * p, d.z * p, q2.w).normalize().invert());
  if (q2.w < 0) q2.set(-q2.x, -q2.y, -q2.z, -q2.w);
  const s = Math.hypot(q2.x, q2.y, q2.z);
  return out.set(q2.x, q2.y, q2.z).multiplyScalar(s > 1e-9 ? 2 * Math.atan2(s, q2.w) / s : 0);
}
var HelperBones = class {
  /** `skeleton`: the bones the skin refers to, in the bind pose; `slotOf`: a humanoid bone's index there, or -1 */
  constructor(specs, skeleton, slotOf) {
    this.specs = specs;
    const find = (name, before) => {
      const slot = slotOf(name), helper = specs.findIndex((s, i) => i < before && s.name === name);
      if (slot < 0 && helper < 0) throw new Error(`gvrm: helper bone ${specs[before].name}: no bone ${name}`);
      return slot >= 0 ? slot : skeleton.length + helper;
    };
    const unit = (x) => new THREE10.Vector3().fromArray(x).normalize();
    this.parents = specs.map((s, k) => find(s.parent, k));
    this.terms = specs.map((s, k) => {
      const { swing, axis } = s;
      if (!swing || !axis) return [];
      return [{ ...s, axis }, ...s.more ?? [], s.second, s.third].flatMap((x) => x ? [{ source: find(x.driver ?? s.driver, k), swing: unit(x.swing ?? swing), axis: unit(x.axis), share: x.share }] : []);
    });
    specs.forEach((s, k) => {
      const bone = new THREE10.Bone(), parent = this.parents[k];
      bone.name = s.name;
      bone.matrixAutoUpdate = bone.matrixWorldAutoUpdate = false;
      bone.matrixWorld.copy((skeleton[parent] ?? this.bones[parent - skeleton.length]).matrixWorld);
      this.bones.push(bone);
    });
  }
  specs;
  bones = [];
  /** per helper its parent's slot and its terms, a slot being an index into the skeleton's bones followed by the helpers */
  parents;
  terms;
  /** after the skeleton moved; `bones` and `restInv`: the skinning's, the skeleton's and then the helpers' */
  update(splatWorld, splatInv, bones, restInv) {
    this.specs.forEach((s, k) => {
      const parent = this.parents[k];
      A.multiplyMatrices(splatInv, bones[parent].matrixWorld).multiply(restInv[parent]).decompose(parentT, parentQ, scale);
      turn.set(0, 0, 0);
      for (const { source, swing, axis, share } of this.terms[k]) {
        B.multiplyMatrices(splatInv, bones[source].matrixWorld).multiply(restInv[source]).decompose(t, q, scale);
        turn.addScaledVector(axis, swingVector(q.premultiply(twist.copy(parentQ).invert()), swing, v).dot(axis) * share);
      }
      const angle = turn.length();
      q.setFromAxisAngle(angle > 1e-9 ? turn.divideScalar(angle) : turn.set(1, 0, 0), angle).premultiply(parentQ);
      a.fromArray(s.joint);
      t.copy(a).applyMatrix4(A).sub(v.copy(a).applyQuaternion(q));
      this.bones[k].matrixWorld.multiplyMatrices(splatWorld, B.compose(t, q, one)).multiply(A.copy(restInv[parent]).invert());
    });
  }
};

// ../../.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/795f0d1e-1265-4559-9e5c-e05d8ca6d398/scratch/three_gvrm_build/src/skeleton.ts
import * as THREE11 from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { VRMLoaderPlugin, VRMUtils } from "@pixiv/three-vrm";
async function loadVrm(bytes) {
  const loader = new GLTFLoader();
  loader.register((parser) => new VRMLoaderPlugin(parser, { autoUpdateHumanBones: true }));
  const gltf = await loader.parseAsync(bytes.slice().buffer, ""), vrm = gltf.userData.vrm;
  VRMUtils.removeUnnecessaryVertices(gltf.scene);
  VRMUtils.combineSkeletons(gltf.scene);
  VRMUtils.rotateVRM0(vrm);
  vrm.scene.traverse((o) => {
    o.frustumCulled = false;
  });
  return vrm;
}
function poseVrm(vrm, { scale: scale2, position, quaternion, boneOperations }) {
  vrm.scene.scale.setScalar(scale2);
  vrm.scene.position.fromArray(position ?? [0, 0, 0]);
  vrm.scene.quaternion.fromArray(quaternion);
  for (const op of boneOperations) {
    const raw = vrm.humanoid.getRawBoneNode(op.boneName), normalized = vrm.humanoid.getNormalizedBoneNode(op.boneName);
    if (!raw || !normalized) continue;
    if (op.position) raw.position.add(new THREE11.Vector3(op.position.x, op.position.y, op.position.z));
    if (op.rotation) normalized.rotation.set(THREE11.MathUtils.degToRad(op.rotation.x), THREE11.MathUtils.degToRad(op.rotation.y), THREE11.MathUtils.degToRad(op.rotation.z));
  }
  vrm.humanoid.update();
  vrm.scene.updateMatrixWorld(true);
}
function skeletonBones(vrm) {
  let mesh;
  vrm.scene.traverse((o) => {
    if (!mesh && o.isSkinnedMesh) mesh = o;
  });
  if (mesh) {
    mesh.skeleton.update();
    return mesh.skeleton.bones;
  }
  const nodes = Object.keys(vrm.humanoid.humanBones).map((name) => vrm.humanoid.getRawBoneNode(name)).filter((n) => n !== null);
  return [...new Set(nodes)];
}
function boneSlot(vrm, bones, name) {
  const node = vrm.humanoid.getRawBoneNode(name);
  return node ? bones.indexOf(node) : -1;
}

// ../../.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/795f0d1e-1265-4559-9e5c-e05d8ca6d398/scratch/three_gvrm_build/src/loader.ts
var GVRMLoader = class {
  constructor(options = {}) {
    this.options = options;
  }
  options;
  async loadAsync(url, onProgress = this.options.onProgress) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${url}: ${response.status} ${response.statusText}`);
    const total = Number(response.headers.get("content-length") ?? 0);
    let got = 0;
    const counted = onProgress && total && response.body ? response.body.pipeThrough(new TransformStream({ transform(chunk, out) {
      got += chunk.length;
      onProgress(Math.min(1, got / total));
      out.enqueue(chunk);
    } })) : response.body;
    const bytes = new Uint8Array(await new Response(counted).arrayBuffer());
    if (!total) onProgress?.(1);
    return this.parse(bytes, new URL(url, globalThis.location?.href).href);
  }
  /** from the bytes of a .gvrm (version 3 or 2) */
  async parse(bytes, baseUrl) {
    const file = unpackGvrm(bytes), { manifest } = file;
    const vrm = await this.skeleton(file, baseUrl);
    poseVrm(vrm, manifest.vrm);
    vrm.scene.visible = false;
    const splats = new SplatMesh({ fileBytes: file.splats, fileName: manifest.files.splats });
    splats.position.fromArray(manifest.splats.transform.position);
    splats.quaternion.fromArray(manifest.splats.transform.quaternion);
    await splats.initialized;
    splats.maxSh = this.options.shDegree ?? 2;
    splats.updateGenerator();
    splats.updateMatrixWorld(true);
    const skeleton = skeletonBones(vrm), slotOf = (name) => boneSlot(vrm, skeleton, name);
    const helpers = manifest.helpers?.length ? this.helperBones(manifest.helpers, skeleton, slotOf) : void 0;
    const slot = (name) => {
      const helper = manifest.helpers?.findIndex((h) => h.name === name) ?? -1;
      return helper >= 0 ? skeleton.length + helper : slotOf(name);
    };
    const rig = decodeRig(manifest.skin, file.skin, slot);
    return this.create({
      manifest,
      vrm,
      splats,
      rig,
      helpers,
      rigRaw: manifest.rigRaw && file.rigRaw ? decodeRig(manifest.rigRaw, file.rigRaw, slot) : void 0,
      skinned: attachSkinning(splats, [...skeleton, ...helpers?.bones ?? []], rig, this.options.skinningMode ?? SplatSkinningMode2.DUAL_QUATERNION),
      normals: file.normals?.length === manifest.splats.count * 2 ? decodeNormals(file.normals) : void 0
    });
  }
  // what a subclass may make otherwise
  async skeleton(file, _baseUrl) {
    if (!file.vrm) throw new Error("gvrm: the file has no skeleton");
    return loadVrm(file.vrm);
  }
  helperBones(specs, skeleton, slotOf) {
    return new HelperBones(specs, skeleton, slotOf);
  }
  create(parts) {
    return new GVRM(parts);
  }
};

// ../../.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/795f0d1e-1265-4559-9e5c-e05d8ca6d398/scratch/three_gvrm_build/src/envLight.ts
import * as THREE12 from "three";
var Y = [0.282095, 0.488603, 0.488603, 0.488603, 1.092548, 1.092548, 0.315392, 1.092548, 0.546274];
var BAND = [0, 1, 1, 1, 2, 2, 2, 2, 2];
var A_HAT = [Math.PI, 2 * Math.PI / 3, Math.PI / 4];
function basis(x, y, z, out) {
  out[0] = 1;
  out[1] = y;
  out[2] = z;
  out[3] = x;
  out[4] = x * y;
  out[5] = y * z;
  out[6] = 3 * z * z - 1;
  out[7] = x * z;
  out[8] = x * x - y * y;
}
function project(W, H, turnDeg, radiance) {
  const L = Array.from({ length: 9 }, () => new THREE12.Vector3());
  const b = new Array(9);
  const dir = new THREE12.Vector3();
  const rgb = new THREE12.Vector3();
  const turn2 = new THREE12.Quaternion().setFromAxisAngle(new THREE12.Vector3(0, 1, 0), -THREE12.MathUtils.degToRad(turnDeg));
  const dPhi = 2 * Math.PI / W;
  const dTheta = Math.PI / H;
  for (let r = 0; r < H; r++) {
    const theta = (r + 0.5) * dTheta;
    const sinT = Math.sin(theta);
    const dOmega = sinT * dTheta * dPhi;
    for (let c = 0; c < W; c++) {
      const phi = (c + 0.5) * dPhi;
      dir.set(Math.cos(phi) * sinT, Math.cos(theta), Math.sin(phi) * sinT).applyQuaternion(turn2);
      radiance(c, r, dir, rgb);
      basis(dir.x, dir.y, dir.z, b);
      for (let k = 0; k < 9; k++) L[k].addScaledVector(rgb, Y[k] * b[k] * dOmega);
    }
  }
  const coeffs = L.map((l, k) => l.clone().multiplyScalar(A_HAT[BAND[k]] * Y[k]));
  const lum = (v2) => 0.2126 * v2.x + 0.7152 * v2.y + 0.0722 * v2.z;
  const mean = lum(coeffs[0]);
  const dominant = new THREE12.Vector3(lum(coeffs[3]), lum(coeffs[1]), lum(coeffs[2]));
  if (dominant.lengthSq() > 0) dominant.normalize();
  return { coeffs, mean, dominant };
}
var srgbToLinear = (v2) => v2 <= 0.04045 ? v2 / 12.92 : Math.pow((v2 + 0.055) / 1.055, 2.4);
async function loadPanoramaPixels(url, width = 256) {
  const img = new Image();
  img.src = url;
  await img.decode();
  const height = width / 2;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(img, 0, 0, width, height);
  return { data: ctx.getImageData(0, 0, width, height).data, width, height };
}
function panoramaSH(p, turnOrOptions = 0, sunBoost = 4) {
  const turnDeg = typeof turnOrOptions === "number" ? turnOrOptions : turnOrOptions.turn ?? 0;
  const highlightBoost = typeof turnOrOptions === "number" ? sunBoost : turnOrOptions.sunBoost ?? 4;
  return project(p.width, p.height, turnDeg, (c, r, _dir, out) => {
    const k = (r * p.width + c) * 4;
    const R = p.data[k] / 255;
    const G = p.data[k + 1] / 255;
    const B2 = p.data[k + 2] / 255;
    const boost = Math.max(R, G, B2) > 0.97 ? highlightBoost : 1;
    out.set(srgbToLinear(R) * boost, srgbToLinear(G) * boost, srgbToLinear(B2) * boost);
  });
}
function sunSkySH(s) {
  const sunDir = new THREE12.Vector3(
    Math.sin(THREE12.MathUtils.degToRad(s.azimuth)) * Math.cos(THREE12.MathUtils.degToRad(s.elevation)),
    Math.sin(THREE12.MathUtils.degToRad(s.elevation)),
    Math.cos(THREE12.MathUtils.degToRad(s.azimuth)) * Math.cos(THREE12.MathUtils.degToRad(s.elevation))
  );
  const cosSize = Math.cos(THREE12.MathUtils.degToRad(s.size));
  const discSolidAngle = 2 * Math.PI * (1 - cosSize);
  const sunColour = new THREE12.Vector3(1, 0.92, 0.8);
  const zenith = new THREE12.Vector3(0.25, 0.42, 0.8);
  const horizon = new THREE12.Vector3(0.7, 0.8, 0.95);
  const ground = new THREE12.Vector3(0.22, 0.2, 0.17);
  const sunRadiance = s.sun * 0.5 * Math.PI / discSolidAngle;
  return project(256, 128, 0, (_c, _r, dir, out) => {
    if (dir.y >= 0) out.lerpVectors(horizon, zenith, Math.pow(dir.y, 0.6));
    else out.copy(ground);
    if (dir.dot(sunDir) > cosSize) out.addScaledVector(sunColour, sunRadiance);
  });
}
export {
  GVRM,
  GVRMLoader,
  loadPanoramaPixels,
  panoramaSH,
  sunSkySH
};
