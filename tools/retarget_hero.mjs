// Puts the game's existing Mixamo clips (from the old hero rig, assets_src/kunoichi-player.glb) onto a different
// humanoid skeleton, simplifies the mesh and packs it. No Blender needed.
// Usage: node tools/retarget_hero.mjs <rigged.glb> <out.glb>          the hero
//        node tools/retarget_hero.mjs <rigged.glb> <out.glb> --boss   a boss: all the general's clips
import { existsSync, readFileSync } from "node:fs";
import { Document, NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { compressTexture, dedup, meshopt, prune, resample, simplify, weld } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
import sharp from "sharp";
import { Matrix4, Quaternion, Vector3 } from "three";
import { commanderMotion } from "./commander-motion.mjs";
import { addForearmTwists } from "./rig_controls.mjs";
import { restoreSourceTextures } from "./source_textures.mjs";
import { FBXLoader } from "three/addons/loaders/FBXLoader.js";

const [targetPath, outPath] = process.argv.slice(2);
const BOSS = process.argv.includes("--boss");
const texturesAt = process.argv.indexOf("--textures-from");
const textureSource = texturesAt >= 0 ? process.argv[texturesAt + 1] : null;
/**
 * Stance, footwork, guard and the three cuts come from the general's clips, so the hero carries the
 * sword and moves his whole body the same way; the rest (dodge, heal, jump ...) from the original set.
 */
const ENEMY = { idle: "idle", walk: "walk", walk_back: "walk_back", strafe_left: "strafe_left", strafe_right: "strafe_right", turn_left: "turn_left", turn_right: "turn_right", block: "block", block_impact: "block_impact", attack1: "attack1", combo2: "attack2", combo3: "attack3" };
/**
 * Sword motion capture downloaded from Mixamo ("Without Skin" FBX, not committed: see .gitignore).
 * Hero clip name -> file. A clip with a file here replaces the borrowed one of the same name.
 */
const MOCAP = Object.fromEntries(
  Object.entries({ idle: "gs_idle", counter: "gs_crouch_slash", calm_idle: "idle_unarmed", calm_walk: "calm_walk", calm_run: "sprint", attack1: "slash_low", attack2: "slash_power", attack3: "slash_down", death: "death", dodge: "dodge_back", dodge_forward: "dodge_forward", dodge_left: "dodge_left", dodge_right: "dodge_right" })
    .map(([clip, file]) => [clip, `assets_src/mixamo/${file}.fbx`])
    .filter(([, path]) => existsSync(path)),
);
const BOSS_SOURCES = [
  { path: "assets_src/general-clips.glb", clips: (name) => (name === "idle" ? name : undefined) },
  { path: "assets_src/general-clips.glb", clips: (name) => (name === "idle" ? undefined : name) },
];
const SOURCES = BOSS ? BOSS_SOURCES : [
  // The stance first: other clips are carried relative to it.
  ...(MOCAP.idle ? [{ path: MOCAP.idle, clips: () => "idle", inPlace: false }] : []),
  { path: "assets_src/general-clips.glb", clips: (name) => (MOCAP[ENEMY[name]] ? undefined : ENEMY[name]) },
  { path: "assets_src/kunoichi-player.glb", clips: (name) => (Object.values(ENEMY).includes(name) || MOCAP[name] ? undefined : name) },
  ...Object.entries(MOCAP).filter(([clip]) => clip !== "idle").map(([clip, path]) => ({ path, clips: () => clip, inPlace: clip !== "death" })),
];

/** A skeleton-only FBX as a glTF-transform document: joints at their T-pose, one animation. */
function fbxDocument(path) {
  globalThis.self ??= globalThis;
  globalThis.window ??= globalThis;
  const buf = readFileSync(path);
  const root = new FBXLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length), "");
  const doc = new Document();
  const buffer = doc.createBuffer();
  const skin = doc.createSkin();
  const scene = doc.createScene();
  const nodes = new Map();
  const copy = (o) => {
    const node = doc.createNode(o.name).setTranslation(o.position.toArray()).setRotation(o.quaternion.toArray()).setScale(o.scale.toArray());
    nodes.set(o.name, node);
    if (o.isBone) skin.addJoint(node);
    for (const c of o.children) node.addChild(copy(c));
    return node;
  };
  for (const c of root.children) scene.addChild(copy(c));
  const anim = doc.createAnimation("clip");
  for (const track of root.animations[0].tracks) {
    const [name, property] = track.name.split(".");
    const path = { quaternion: "rotation", position: "translation" }[property];
    if (!path || !nodes.has(name)) continue;
    const input = doc.createAccessor().setType("SCALAR").setArray(Float32Array.from(track.times)).setBuffer(buffer);
    const output = doc.createAccessor().setType(path === "rotation" ? "VEC4" : "VEC3").setArray(Float32Array.from(track.values)).setBuffer(buffer);
    const sampler = doc.createAnimationSampler().setInput(input).setOutput(output);
    anim.addSampler(sampler).addChannel(doc.createAnimationChannel().setTargetNode(nodes.get(name)).setTargetPath(path).setSampler(sampler));
  }
  return doc;
}
/** Target joint name -> Mixamo name. Unlisted joints keep their rest pose. */
const RENAME = { Spine02: "Spine", Spine01: "Spine1", Spine: "Spine2", neck: "Neck" };
/** Child used to measure a bone's rest direction. */
const AIM = {
  Spine: "Spine1", Spine1: "Spine2", Spine2: "Neck", Neck: "Head",
  LeftShoulder: "LeftArm", LeftArm: "LeftForeArm", LeftForeArm: "LeftHand", LeftHand: "LeftHandMiddle1",
  RightShoulder: "RightArm", RightArm: "RightForeArm", RightForeArm: "RightHand", RightHand: "RightHandMiddle1",
  LeftUpLeg: "LeftLeg", LeftLeg: "LeftFoot", LeftFoot: "LeftToeBase",
  RightUpLeg: "RightLeg", RightLeg: "RightFoot", RightFoot: "RightToeBase",
};
for (const s of ["Left", "Right"]) for (const f of ["Thumb", "Index", "Middle", "Ring", "Pinky"]) for (const i of [1, 2]) AIM[`${s}Hand${f}${i}`] = `${s}Hand${f}${i + 1}`;

await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder });
const dst = await io.read(targetPath);
const clean = (n) => n.replace(/^.*\|/, "").replace(/^mixamorig\d*[:_]?/i, "");

const trs = (node) => ({ t: new Vector3(...node.getTranslation()), r: new Quaternion(...node.getRotation()), s: new Vector3(...node.getScale()) });
/** World pose of every node, with optional per-node local overrides. */
function worldPose(doc, local = new Map()) {
  const out = new Map();
  const walk = (node, parent) => {
    const l = { ...trs(node), ...local.get(node) };
    const m = new Matrix4().compose(l.t, l.r, l.s).premultiply(parent);
    const p = new Vector3(), q = new Quaternion(), s = new Vector3();
    m.decompose(p, q, s);
    out.set(node, { m, p, q });
    for (const c of node.listChildren()) walk(c, m);
  };
  for (const scene of doc.getRoot().listScenes()) for (const n of scene.listChildren()) walk(n, new Matrix4());
  return out;
}
const joints = (doc, name) => new Map(doc.getRoot().listSkins()[0].listJoints().map((j) => [name(j.getName()), j]));
/** The older Grab3D body is slight and has its own spine names. */
const GRAB3D = dst.getRoot().listSkins()[0].listJoints().some((j) => j.getName() === "Spine02");
for (const j of dst.getRoot().listSkins()[0].listJoints()) j.setName(`mixamorig:${(GRAB3D ? RENAME[j.getName()] : undefined) ?? j.getName()}`);
const tj = joints(dst, clean);
for (const a of dst.getRoot().listAnimations()) a.dispose();

const tRest = worldPose(dst);
let src, sj, sRest, ratio, hipS, alignOf;
const dir = (map, pose, a, b) => pose.get(map.get(b)).p.clone().sub(pose.get(map.get(a)).p).normalize();
const hipT = tj.get("Hips");
const floor = (map, pose) => Math.min(...["LeftToeBase", "RightToeBase"].map((n) => pose.get(map.get(n)).p.y));
const sample = (channel, time) => {
  const s = channel.getSampler(), ti = s.getInput(), out = s.getOutput(), n = ti.getCount();
  let i = 0;
  while (i < n - 2 && ti.getScalar(i + 1) < time) i++;
  const a = ti.getScalar(i), b = ti.getScalar(Math.min(i + 1, n - 1));
  const k = s.getInterpolation() === "STEP" || b <= a ? 0 : Math.min(1, Math.max(0, (time - a) / (b - a)));
  const x = out.getElement(i, []), y = out.getElement(Math.min(i + 1, n - 1), []);
  if (x.length === 4) return new Quaternion(...x).normalize().slerp(new Quaternion(...y).normalize(), k);
  return new Vector3(...x).lerp(new Vector3(...y), k);
};

/**
 * The two-handed clips put the left hand on the grip; broader shoulders pull it off. Where the
 * source hands are together, bend the target's left arm so they stay together (two-bone IK).
 */
function gripIK(now, world, rot, f, hipsAt) {
  const [sl, sr] = ["LeftHand", "RightHand"].map((n) => now.get(sj.get(n)).p);
  const weight = Math.min(1, Math.max(0, (0.35 - sl.distanceTo(sr)) / 0.12));
  if (!weight) return;
  const [arm, fore, hand, right] = ["LeftArm", "LeftForeArm", "LeftHand", "RightHand"].map((n) => tj.get(n));
  const local = new Map([...rot].map(([n, v]) => [n, { r: new Quaternion().fromArray(v, f * 4) }]));
  local.get(hipT).t = hipsAt;
  const pose = worldPose(dst, local);
  const a = pose.get(arm).p, b = pose.get(fore).p, c = pose.get(hand).p;
  const goal = pose.get(right).p.clone().add(sl.clone().sub(sr).multiplyScalar(ratio));
  goal.lerp(c, 1 - weight);
  const upper = a.distanceTo(b), lower = b.distanceTo(c);
  const u = goal.clone().sub(a);
  const d = Math.min(upper + lower - 1e-4, Math.max(Math.abs(upper - lower) + 1e-4, u.length()));
  u.normalize();
  const pole = b.clone().sub(a);
  pole.addScaledVector(u, -pole.dot(u)).normalize();
  const x = (upper * upper + d * d - lower * lower) / (2 * d);
  const elbow = a.clone().addScaledVector(u, x).addScaledVector(pole, Math.sqrt(Math.max(0, upper * upper - x * x)));
  const wrist = a.clone().addScaledVector(u, d);
  const unit = (p, q) => q.clone().sub(p).normalize();
  const r1 = new Quaternion().setFromUnitVectors(unit(a, b), unit(a, elbow));
  const moved = c.clone().sub(b).applyQuaternion(r1).add(elbow);
  const r2 = new Quaternion().setFromUnitVectors(unit(elbow, moved), unit(elbow, wrist));
  const qArm = r1.clone().multiply(world.get(arm));
  const qFore = r2.multiply(r1).multiply(world.get(fore));
  const qHand = world.get(hand);
  const put = (node, parentQ, q) => parentQ.clone().invert().multiply(q).normalize().toArray(rot.get(node), f * 4);
  put(arm, world.get(arm.getParentNode()), qArm);
  put(fore, qArm, qFore);
  put(hand, qFore, qHand);
}

/**
 * Straighten the wrists. First swivel the elbow about the shoulder-wrist line (the hand, and so the
 * blade, doesn't move), then turn the hand for whatever bend is still beyond `MAX_BEND`.
 */
const MAX_BEND = { Left: (28 * Math.PI) / 180, Right: (38 * Math.PI) / 180 };
function relaxWrists(local, swivel, keepBlade = false) {
  for (const side of ["Left", "Right"]) {
    const [arm, fore, hand, middle] = ["Arm", "ForeArm", "Hand", "HandMiddle1"].map((n) => tj.get(side + n));
    const pose = worldPose(dst, local);
    const [a, b, c, m] = [arm, fore, hand, middle].map((n) => pose.get(n).p);
    const axis = c.clone().sub(a).normalize();
    const handDir = m.clone().sub(c).normalize();
    const foreAt = (phi) => c.clone().sub(b.clone().sub(a).applyAxisAngle(axis, phi).add(a)).normalize();
    const was = swivel[side];
    let best = 0, score = Infinity;
    for (let deg = -75; deg <= 75; deg += 3) {
      const phi = (deg * Math.PI) / 180;
      // Prefer the authored elbow, and don't jump between frames.
      const s = foreAt(phi).angleTo(handDir) ** 2 + 0.25 * phi * phi + (was === undefined ? 0 : 1.5 * (phi - was) ** 2);
      if (s < score) [best, score] = [phi, s];
    }
    swivel[side] = best;
    const turn = new Quaternion().setFromAxisAngle(axis, best);
    const qArm = turn.clone().multiply(pose.get(arm).q);
    const qFore = turn.clone().multiply(pose.get(fore).q);
    let qHand = pose.get(hand).q.clone();
    const foreDir = foreAt(best);
    const bend = handDir.angleTo(foreDir);
    if (bend > MAX_BEND[side] && !(keepBlade && side === "Right")) {
      const straighten = new Quaternion().setFromUnitVectors(handDir, foreDir);
      qHand = new Quaternion().slerp(straighten, 1 - MAX_BEND[side] / bend).multiply(qHand);
    }
    const parentQ = pose.get(arm.getParentNode()).q;
    local.get(arm).r = parentQ.clone().invert().multiply(qArm).normalize();
    local.get(fore).r = qArm.clone().invert().multiply(qFore).normalize();
    local.get(hand).r = qFore.clone().invert().multiply(qHand).normalize();
  }
}

let idle;
/** Fixes for captured clips so the hero keeps a swordsman's carriage. */
function posture(local, name) {
  // The captured dodges hold a bow: keep the legs and trunk, carry the sword as in the stance.
  if (name.startsWith("dodge")) {
    for (const n of order) if (/(Shoulder|Arm|Hand)/.test(n.getName())) local.get(n).r.copy(idle.rot.get(n));
    return;
  }
  if (!name.startsWith("attack") && name !== "counter") return;
  // The big-sword cuts fold at the waist: take out most of the forward and side lean, keep the turn.
  const pose = worldPose(dst, local);
  const up = pose.get(tj.get("Neck")).p.clone().sub(pose.get(hipT).p).normalize();
  const delta = new Quaternion().slerp(new Quaternion().setFromUnitVectors(up, new Vector3(0, 1, 0)), 0.6);
  const spine = tj.get("Spine");
  const parent = pose.get(spine.getParentNode()).q;
  local.get(spine).r = parent.clone().invert().multiply(delta.multiply(pose.get(spine).q)).normalize();
}
const buffer = dst.getRoot().listBuffers()[0];
const accessor = (type, array) => dst.createAccessor().setType(type).setArray(array).setBuffer(buffer);
const order = [...worldPose(dst).keys()].filter((n) => [...tj.values()].includes(n)); // parents first
for (const source of SOURCES) {
src = source.path.endsWith(".fbx") ? fbxDocument(source.path) : await io.read(source.path);
sj = joints(src, clean);
sRest = worldPose(src);
/** Per bone: rotation taking the target's rest direction onto the source's (A-pose to T-pose). */
const align = new Map();
for (const [name, node] of tj) {
  const child = AIM[name];
  if (child && tj.has(child) && sj.has(child) && sj.has(name)) align.set(node, new Quaternion().setFromUnitVectors(dir(tj, tRest, name, child), dir(sj, sRest, name, child)));
}
// Direction alone leaves the wrist's roll free, which tipped the sword the wrong way: match the
// whole hand (finger direction and knuckle line), and let the fingers follow it.
for (const side of ["Left", "Right"]) {
  const frame = (map, pose) => {
    const p = (n) => pose.get(map.get(`${side}Hand${n}`)).p;
    const along = p("Index1").clone().sub(p("Pinky1")).normalize();
    const out = p("Middle1").clone().sub(p(""));
    out.addScaledVector(along, -out.dot(along)).normalize();
    return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(along.clone().cross(out), along, out));
  };
  const hand = frame(sj, sRest).multiply(frame(tj, tRest).invert());
  align.set(tj.get(`${side}Hand`), hand);
  // The arm rolls with its hand. Matching only its direction left the roll to chance, and all of the
  // difference wrung the wrist (the hand and sword stay put either way).
  for (const [bone, child] of [["Arm", "ForeArm"], ["ForeArm", "Hand"]]) {
    const from = dir(tj, tRest, side + bone, side + child).applyQuaternion(hand);
    align.set(tj.get(side + bone), new Quaternion().setFromUnitVectors(from, dir(sj, sRest, side + bone, side + child)).multiply(hand));
  }
  for (const f of ["Thumb", "Index", "Middle", "Ring", "Pinky"])
    for (const i of [1, 2]) {
      const bone = `${side}Hand${f}${i}`, child = `${side}Hand${f}${i + 1}`;
      const from = dir(tj, tRest, bone, child).applyQuaternion(hand);
      align.set(tj.get(bone), new Quaternion().setFromUnitVectors(from, dir(sj, sRest, bone, child)).multiply(hand));
    }
}
alignOf = (node) => {
  for (let n = node; n; n = n.getParentNode?.()) {
    if (align.has(n)) return align.get(n);
    if (clean(n.getName()) === "Hips") break;
  }
  return new Quaternion();
};
hipS = sj.get("Hips");
ratio = (tRest.get(hipT).p.y - floor(tj, tRest)) / (sRest.get(hipS).p.y - floor(sj, sRest));
console.log("arm rest direction: source", dir(sj, sRest, "LeftArm", "LeftForeArm").toArray().map((v) => v.toFixed(2)), "target", dir(tj, tRest, "LeftArm", "LeftForeArm").toArray().map((v) => v.toFixed(2)));
console.log("toe direction (facing): source", dir(sj, sRest, "LeftFoot", "LeftToeBase").toArray().map((v) => v.toFixed(2)), "target", dir(tj, tRest, "LeftFoot", "LeftToeBase").toArray().map((v) => v.toFixed(2)), "hip ratio", ratio.toFixed(3));
for (const clip of src.getRoot().listAnimations()) {
  const name = source.clips(clip.getName());
  if (!name) continue;
  const channels = clip.listChannels();
  const duration = Math.max(...channels.map((c) => c.getSampler().getInput().getMax([])[0]));
  const frames = Math.max(2, Math.round(duration * 30) + 1);
  const times = new Float32Array(frames);
  const rot = new Map(order.map((n) => [n, new Float32Array(frames * 4)]));
  const hipPos = new Float32Array(frames * 3);
  const swivel = {};
  for (let f = 0; f < frames; f++) {
    const time = (f / (frames - 1)) * duration;
    times[f] = time;
    const posedSource = new Map();
    for (const c of channels) {
      const node = c.getTargetNode(), path = c.getTargetPath();
      if (!node || path === "weights") continue;
      if (!posedSource.has(node)) posedSource.set(node, {});
      posedSource.get(node)[path === "rotation" ? "r" : path === "translation" ? "t" : "s"] = sample(c, time);
    }
    const now = worldPose(src, posedSource);
    const world = new Map();
    const parentQ = (n) => world.get(n.getParentNode()) ?? tRest.get(n.getParentNode())?.q ?? new Quaternion();
    for (const node of order) {
      const s = sj.get(clean(node.getName()));
      const q = s
        ? now.get(s).q.clone().multiply(sRest.get(s).q.clone().invert()).multiply(alignOf(node)).multiply(tRest.get(node).q)
        : parentQ(node).clone().multiply(trs(node).r);
      world.set(node, q);
      parentQ(node).clone().invert().multiply(q).normalize().toArray(rot.get(node), f * 4);
    }
    const parent = hipT.getParentNode();
    const at = now.get(hipS).p.clone().sub(sRest.get(hipS).p).multiplyScalar(ratio).add(tRest.get(hipT).p);
    if (parent) at.applyMatrix4(tRest.get(parent).m.clone().invert());
    at.toArray(hipPos, f * 3);
    if (!name.startsWith("calm_")) gripIK(now, world, rot, f, at);
    const local = new Map(order.map((n) => [n, { r: new Quaternion().fromArray(rot.get(n), f * 4) }]));
    local.get(hipT).t = at;
    if (!name.startsWith("calm_")) relaxWrists(local, swivel, true);
    if (source.inPlace) posture(local, name);
    for (const n of order) local.get(n).r.toArray(rot.get(n), f * 4);
  }
  // The game moves the body itself: take out the walk-across of a captured swing, keep the weight shift.
  if (source.inPlace) {
    const last = (frames - 1) * 3;
    for (const axis of [0, 2]) {
      const from = hipPos[axis], drift = hipPos[last + axis] - from;
      const restAt = idle.hips.getComponent(axis);
      for (let f = 0; f < frames; f++) hipPos[f * 3 + axis] = restAt + (hipPos[f * 3 + axis] - from - drift * (f / (frames - 1))) * 0.5;
    }
  }
  if (name === "idle") idle = { rot: new Map(order.map((n) => [n, new Quaternion().fromArray(rot.get(n), 0)])), hips: new Vector3().fromArray(hipPos, 0) };
  const anim = dst.createAnimation(name);
  const input = accessor("SCALAR", times);
  const add = (node, path, type, array) => {
    const sampler = dst.createAnimationSampler().setInput(input).setOutput(accessor(type, array));
    anim.addSampler(sampler).addChannel(dst.createAnimationChannel().setTargetNode(node).setTargetPath(path).setSampler(sampler));
  };
  for (const node of order) add(node, "rotation", "VEC4", rot.get(node));
  add(hipT, "translation", "VEC3", hipPos);
}
}

/*
 * Hand-authored katana poses. The source guard crouches with the blade on the floor and its
 * finisher barely moves, so those four clips are built here from the idle stance: hand targets
 * and blade direction per key, solved with two-bone IK. Character space: +Z forward, +X left.
 */
const v = (x, y, z) => new Vector3(x, y, z);
const bone = (n) => tj.get(n);
const posed = (local) => worldPose(dst, local);
/** Turn `node` (and what hangs from it) by a world-space rotation. */
function turnWorld(local, node, delta) {
  const pose = posed(local);
  const parent = pose.get(node.getParentNode())?.q ?? new Quaternion();
  local.get(node).r = parent.clone().invert().multiply(delta.clone().multiply(pose.get(node).q)).normalize();
}
function setWorld(local, node, q) {
  const parent = posed(local).get(node.getParentNode())?.q ?? new Quaternion();
  local.get(node).r = parent.clone().invert().multiply(q).normalize();
}
function twoBone(local, names, goal, poleDir) {
  const [upperNode, midNode, endNode] = names.map(bone);
  const pose = posed(local);
  const a = pose.get(upperNode).p, b = pose.get(midNode).p, c = pose.get(endNode).p;
  const upper = a.distanceTo(b), lower = b.distanceTo(c);
  const u = goal.clone().sub(a);
  const d = Math.min(upper + lower - 1e-4, Math.max(Math.abs(upper - lower) + 1e-4, u.length()));
  u.normalize();
  const pole = poleDir.clone().addScaledVector(u, -poleDir.dot(u)).normalize();
  const x = (upper * upper + d * d - lower * lower) / (2 * d);
  const elbow = a.clone().addScaledVector(u, x).addScaledVector(pole, Math.sqrt(Math.max(0, upper * upper - x * x)));
  const unit = (p, q) => q.clone().sub(p).normalize();
  turnWorld(local, upperNode, new Quaternion().setFromUnitVectors(unit(a, b), unit(a, elbow)));
  const now = posed(local);
  turnWorld(local, midNode, new Quaternion().setFromUnitVectors(unit(now.get(midNode).p, now.get(endNode).p), unit(now.get(midNode).p, a.clone().addScaledVector(u, d))));
}
const basis = (along, edge) => {
  const y = along.clone().normalize();
  const z = edge.clone().addScaledVector(y, -edge.dot(y)).normalize();
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(y.clone().cross(z), y, z));
};
const idleLocal = () => new Map(order.map((n) => [n, { r: idle.rot.get(n).clone(), ...(n === hipT ? { t: idle.hips.clone() } : {}) }]));
const rest = posed(idleLocal());
const at = (n) => rest.get(bone(n)).p.clone();
const fingers = (pose) => {
  const p = (n) => pose.get(bone(n)).p;
  return [p("RightHandIndex1").clone().sub(p("RightHandPinky1")), p("RightHandMiddle1").clone().sub(p("RightHand"))];
};
const IDLE = { hand: at("RightHand"), blade: fingers(rest)[0].normalize(), twist: 0, lean: 0, hips: v(0, 0, 0), step: 0, wide: 0, back: 0 };

function solve(k) {
  const local = idleLocal();
  const hips = local.get(hipT);
  const parent = rest.get(hipT.getParentNode())?.m ?? new Matrix4();
  hips.t = hips.t.clone().applyMatrix4(parent).add(k.hips).applyMatrix4(parent.clone().invert());
  const torso = new Quaternion().setFromAxisAngle(v(0, 1, 0), k.twist).multiply(new Quaternion().setFromAxisAngle(v(1, 0, 0), k.lean));
  turnWorld(local, bone("Spine"), torso);
  turnWorld(local, bone("Neck"), torso.clone().invert()); // eyes stay on the opponent
  // Feet planted: `wide` spreads them, `step` moves the front (left) one, `back` the rear one.
  for (const [side, dx, dz] of [["Left", k.wide, k.step], ["Right", -k.wide, -k.back]]) {
    const foot = at(`${side}Foot`).add(v(dx, 0, dz));
    twoBone(local, [`${side}UpLeg`, `${side}Leg`, `${side}Foot`], foot, v(side === "Left" ? 0.2 : -0.2, 0, 1));
    setWorld(local, bone(`${side}Foot`), rest.get(bone(`${side}Foot`)).q);
  }
  // Elbows out and down; each hand wraps the hilt with its knuckles in line with its own forearm.
  const grip = (side, goal, pole) => {
    twoBone(local, [`${side}Arm`, `${side}ForeArm`, `${side}Hand`], goal, pole);
    const pose = posed(local);
    const p = (n) => pose.get(bone(`${side}${n}`)).p;
    const along = p("HandIndex1").clone().sub(p("HandPinky1"));
    const edge = p("HandMiddle1").clone().sub(p("Hand"));
    const forearm = p("Hand").clone().sub(p("ForeArm")).normalize();
    turnWorld(local, bone(`${side}Hand`), basis(k.blade, forearm).multiply(basis(along, edge).invert()));
  };
  const blade = k.blade.clone().normalize();
  grip("Right", k.hand, v(-1, -0.6, -0.2));
  grip("Left", posed(local).get(bone("RightHand")).p.clone().addScaledVector(blade, -0.12), v(1, -0.7, -0.1));
  return local;
}

/**
 * Cubic Hermite through the keys: speed carries through a key (a cut doesn't stop halfway), and
 * eases to rest only at the ends and at holds.
 */
function spline(keys, t) {
  const i = Math.max(0, keys.findIndex(([kt]) => kt >= t) - 1);
  const [t0, a] = keys[i], [t1, b] = keys[i + 1];
  const h = t1 - t0;
  const x = Math.min(1, Math.max(0, (t - t0) / h));
  const x2 = x * x, x3 = x2 * x;
  const w = [2 * x3 - 3 * x2 + 1, (x3 - 2 * x2 + x) * h, -2 * x3 + 3 * x2, (x3 - x2) * h];
  /** Slope at key j for one value; zero where the value turns round or rests. */
  const slope = (j, get) => {
    if (j <= 0 || j >= keys.length - 1) return 0;
    const before = (get(keys[j][1]) - get(keys[j - 1][1])) / (keys[j][0] - keys[j - 1][0]);
    const after = (get(keys[j + 1][1]) - get(keys[j][1])) / (keys[j + 1][0] - keys[j][0]);
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  };
  const value = (get) => w[0] * get(a) + w[1] * slope(i, get) + w[2] * get(b) + w[3] * slope(i + 1, get);
  const k = {};
  for (const name of Object.keys(a))
    k[name] = typeof a[name] === "number" ? value((o) => o[name]) : v(value((o) => o[name].x), value((o) => o[name].y), value((o) => o[name].z));
  k.blade.normalize();
  return k;
}

function authored(name, keys) {
  dst.getRoot().listAnimations().find((a) => a.getName() === name)?.dispose();
  const duration = keys.at(-1)[0];
  const frames = Math.round(duration * 30) + 1;
  const times = new Float32Array(frames);
  const rot = new Map(order.map((n) => [n, new Float32Array(frames * 4)]));
  const hipPos = new Float32Array(frames * 3);
  const swivel = {};
  for (let f = 0; f < frames; f++) {
    const t = (times[f] = (f / (frames - 1)) * duration);
    const local = solve(spline(keys, t));
    relaxWrists(local, swivel);
    for (const n of order) local.get(n).r.toArray(rot.get(n), f * 4);
    local.get(hipT).t.toArray(hipPos, f * 3);
  }
  const anim = dst.createAnimation(name);
  const input = accessor("SCALAR", times);
  for (const [node, path, type, array] of [...order.map((n) => [n, "rotation", "VEC4", rot.get(n)]), [hipT, "translation", "VEC3", hipPos]]) {
    const sampler = dst.createAnimationSampler().setInput(input).setOutput(accessor(type, array));
    anim.addSampler(sampler).addChannel(dst.createAnimationChannel().setTargetNode(node).setTargetPath(path).setSampler(sampler));
  }
}

const key = (hand, blade, more = {}) => ({ hand: v(...hand), blade: v(...blade), twist: 0, lean: 0, hips: v(0, 0, 0), step: 0, wide: 0, back: 0, ...more });
// Guard: trunk upright, hands before the chest, blade rising across the line. The hit drives it back.
const guard = key([-0.1, 1.08, 0.36], [0.3, 0.8, 0.45], { twist: -0.12, hips: v(0, -0.05, 0), step: 0.1, wide: 0.05 });
const breathe = { ...guard, hand: v(-0.1, 1.095, 0.36), hips: v(0, -0.04, 0) };
const jolt = { ...guard, hand: v(-0.12, 1.12, 0.24), blade: v(0.34, 0.9, 0.2), lean: -0.02, hips: v(0, -0.09, -0.08) };
if (!BOSS) {
authored("block", [[0, guard], [0.8, breathe], [1.6, guard]]);
const charge = key([-0.12, 1.13, 0.4], [0.12, 0.95, 0.28], { hips: v(0, -0.025, 0), wide: 0 });
authored("curse", [[0, IDLE], [0.15, charge], [0.25, charge], [0.42, IDLE]]);
authored("curse_surge", [[0, IDLE], [0.65, charge], [1.1, charge], [1.5, charge], [2.2, IDLE]]);
// Power-up: gather with the blade upright before the face, then drive it to the sky.
const gather = key([-0.08, 1.02, 0.3], [0.04, 1, 0.12], { lean: 0.12, hips: v(0, -0.12, 0), step: 0.08, wide: 0.1 });
const sky = key([-0.14, 1.72, 0.22], [0.06, 1, -0.05], { lean: -0.12, hips: v(0, -0.02, 0), step: 0.08, wide: 0.1 });
authored("power_up", [[0, guard], [0.28, gather], [0.55, sky], [0.95, { ...sky, hand: v(-0.14, 1.75, 0.22) }], [1.15, guard]]);
authored("block_impact", [[0, guard], [0.07, jolt], [0.32, guard]]);
// Finisher: draw back to the right ear, drive the point through, hold, pull out, flick, settle.
const ready = key([-0.3, 1.2, 0.08], [0.18, 0.05, 1], { twist: -0.55, lean: -0.08, hips: v(0, -0.04, -0.08) });
const thrust = key([-0.06, 1.0, 0.7], [0.03, -0.2, 1], { twist: 0.3, lean: 0.3, hips: v(0, -0.14, 0.18), step: 0.26 });
const deep = { ...thrust, hand: v(-0.06, 0.95, 0.74), lean: 0.36, hips: v(0, -0.17, 0.2) };
const out = key([-0.26, 1.06, 0.2], [0.05, -0.12, 1], { twist: -0.3, lean: 0.05, hips: v(0, -0.08, 0.02), step: 0.12 });
const flick = key([-0.5, 0.92, 0.34], [-0.75, -0.45, 0.5], { twist: -0.45, hips: v(0, -0.06, 0) });
for (const [name, T] of [["finisher", [0.45, 0.81, 1.6, 1.85, 2.15, 2.7]], ["deathblow", [0.2, 0.36, 0.87, 1.02, 1.2, 1.45]]])
  authored(name, [[0, IDLE], [T[0], ready], [T[1], thrust], [T[2], deep], [T[3], out], [T[4], flick], [T[5], IDLE]]);
carriage();
}

/**
 * Standing and walking with the sword put away, built on the body's own bind pose: chest up, weight
 * over both feet, arms hanging clear of the armour. The planted foot moves back at exactly
 * WALK_SPEED, so it does not skate (src/chars/scabbard.ts CALM_SPEED).
 */
function carriage() {
  const bind = posed(new Map(order.map((n) => [n, {}])));
  const at = (n) => bind.get(bone(n)).p.clone();
  const reach = (a, b, c) => at(a).distanceTo(at(b)) + at(b).distanceTo(at(c));
  const legLength = reach("LeftUpLeg", "LeftLeg", "LeftFoot");
  const armLength = reach("LeftArm", "LeftForeArm", "LeftHand");
  const ankle = (at("LeftFoot").y + at("RightFoot").y) / 2;
  const hipHeight = at("LeftUpLeg").y - ankle;
  const half = Math.abs(at("LeftUpLeg").x - at("RightUpLeg").x) / 2;
  const turnY = (a) => new Quaternion().setFromAxisAngle(v(0, 1, 0), a);
  const turnX = (a) => new Quaternion().setFromAxisAngle(v(1, 0, 0), a);
  /** How far the hips drop from the bind pose so a leg `back` behind still reaches. */
  const drop = (back) => Math.max(0, hipHeight - Math.sqrt(Math.max(0, (legLength * 0.985) ** 2 - back * back)));
  function pose({ hips, pelvis, chest, lean, feet, hands, neck = 0.8 }) {
    const local = new Map(order.map((n) => [n, { r: trs(n).r, ...(n === hipT ? { t: trs(n).t } : {}) }]));
    const parent = bind.get(hipT.getParentNode())?.m ?? new Matrix4();
    local.get(hipT).t = trs(hipT).t.applyMatrix4(parent).add(hips).applyMatrix4(parent.clone().invert());
    turnWorld(local, hipT, turnY(pelvis));
    turnWorld(local, bone("Spine"), turnY(chest - pelvis).multiply(turnX(lean)));
    turnWorld(local, bone("Neck"), turnY(-chest).multiply(turnX(-lean * neck)));
    for (const [i, side] of [[0, "Left"], [1, "Right"]]) {
      const sign = i ? -1 : 1;
      const f = feet[i];
      twoBone(local, [`${side}UpLeg`, `${side}Leg`, `${side}Foot`], v(sign * f.x, ankle + f.y, f.z), v(sign * 0.12, 0, 1));
      setWorld(local, bone(`${side}Foot`), turnY(sign * f.out).multiply(turnX(f.pitch)).multiply(bind.get(bone(`${side}Foot`)).q));
      const shoulder = posed(local).get(bone(`${side}Arm`)).p;
      const h = hands[i];
      const goal = shoulder.clone().add(v(sign * h.out, -h.down * armLength, h.forward));
      twoBone(local, [`${side}Arm`, `${side}ForeArm`, `${side}Hand`], goal, h.pole ?? v(sign * 0.5, 0, -1));
      // The hand stays as modelled on its forearm (a relaxed fist), unless it must aim a blade.
      if (!h.blade) continue;
      const now = posed(local);
      const p = (n) => now.get(bone(`${side}${n}`)).p;
      const along = p("HandIndex1").clone().sub(p("HandPinky1"));
      const edge = p("HandMiddle1").clone().sub(p("Hand"));
      const forearm = p("Hand").clone().sub(p("ForeArm")).normalize();
      turnWorld(local, bone(`${side}Hand`), basis(h.blade, forearm).multiply(basis(along, edge).invert()));
    }
    return local;
  }
  function clip(name, duration, at) {
    dst.getRoot().listAnimations().find((a) => a.getName() === name)?.dispose();
    const frames = Math.round(duration * 30) + 1;
    const times = new Float32Array(frames);
    const rot = new Map(order.map((n) => [n, new Float32Array(frames * 4)]));
    const hipPos = new Float32Array(frames * 3);
    for (let f = 0; f < frames; f++) {
      const u = f / (frames - 1);
      times[f] = u * duration;
      const local = pose(at(u % 1));
      for (const n of order) local.get(n).r.toArray(rot.get(n), f * 4);
      local.get(hipT).t.toArray(hipPos, f * 3);
    }
    const anim = dst.createAnimation(name);
    const input = accessor("SCALAR", times);
    for (const [node, path, type, array] of [...order.map((n) => [n, "rotation", "VEC4", rot.get(n)]), [hipT, "translation", "VEC3", hipPos]]) {
      const sampler = dst.createAnimationSampler().setInput(input).setOutput(accessor(type, array));
      anim.addSampler(sampler).addChannel(dst.createAnimationChannel().setTargetNode(node).setTargetPath(path).setSampler(sampler));
    }
  }
  const TAU = Math.PI * 2;
  // Standing: feet a little wider than the hips and turned out, a slow breath, hands by the thighs.
  clip("calm_idle", 4, (u) => {
    const breath = Math.sin(u * TAU);
    return {
      hips: v(0.006 * Math.sin(u * TAU + 1), -drop(0.1) * 0.5 + 0.003 * breath, 0),
      pelvis: 0, chest: 0, lean: -0.015 - 0.012 * breath,
      feet: [{ x: half + 0.09, y: 0, z: 0.03, out: 0.2, pitch: 0 }, { x: half + 0.09, y: 0, z: -0.03, out: 0.2, pitch: 0 }],
      hands: [0, 1].map(() => ({ out: 0.13, down: 0.95, forward: 0.03 + 0.006 * breath })),
    };
  });
  // The walk follows the owner's reference videos (a mannequin seen from front and side).
  const PERIOD = 1.15, STANCE = 0.6, SPEED = 1.2;
  const span = (SPEED * PERIOD * STANCE) / 2;
  const smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  const foot = (p) => {
    const x = half + 0.02;
    if (p < STANCE) {
      const k = p / STANCE;
      const lift = smooth(0.65, 1, k);
      return { x, out: 0.1, z: span - 2 * span * k, y: 0.07 * lift, pitch: -0.25 * (1 - smooth(0, 0.2, k)) + 0.55 * lift };
    }
    const k = (p - STANCE) / (1 - STANCE);
    // Leaves and lands at the ground's speed.
    const m = -2 * span * ((1 - STANCE) / STANCE);
    const k2 = k * k, k3 = k2 * k;
    const z = (2 * k3 - 3 * k2 + 1) * -span + (k3 - 2 * k2 + k) * m + (-2 * k3 + 3 * k2) * span + (k3 - k2) * m;
    return { x, out: 0.1, z, y: 0.07 * (1 - smooth(0, 0.7, k)) + 0.08 * Math.sin(Math.PI * k), pitch: 0.55 * (1 - smooth(0, 0.5, k)) - 0.25 * smooth(0.5, 1, k) };
  };
  // Upright and easy: arms hang a little clear of the body and swing gently.
  clip("calm_walk", PERIOD, (u) => {
    const swing = Math.cos(u * TAU);
    return {
      hips: v(0.018 * Math.sin((u + 0.05) * TAU), -drop(span) * 0.55 + 0.018 * Math.cos((u - 0.3) * 2 * TAU), 0),
      pelvis: -0.07 * swing,
      chest: 0.06 * swing,
      lean: 0.03,
      feet: [foot(u), foot((u + 0.5) % 1)],
      hands: [-swing, swing].map((k) => ({ out: 0.15, down: 0.93 - 0.03 * Math.max(0, k), forward: 0.02 + 0.15 * k })),
    };
  });

  /* The running clips keep their captured legs. The trunk is steadied: the capture folds over and
     wrings at the chest, which buries the arms in the armour. */
  const UP = v(0, 1, 0);
  function rework(name, { twist, lean, arms }) {
    const anim = dst.getRoot().listAnimations().find((a) => a.getName() === name);
    if (!anim) return;
    const tracks = anim.listChannels().map((c) => ({ node: c.getTargetNode(), path: c.getTargetPath(), a: c.getSampler().getOutput().getArray() }));
    const count = anim.listSamplers()[0].getInput().getCount();
    const read = (f) => {
      const local = new Map(order.map((n) => [n, { r: trs(n).r, ...(n === hipT ? { t: trs(n).t } : {}) }]));
      for (const { node, path, a } of tracks) {
        if (path === "rotation") local.get(node).r = new Quaternion().fromArray(a, f * 4);
        else local.get(node).t = new Vector3().fromArray(a, f * 3);
      }
      return local;
    };
    const where = (now, n) => now.get(bone(n)).p;
    const stride = Array.from({ length: count }, (_, f) => { const now = posed(read(f)); return where(now, "LeftFoot").z - where(now, "RightFoot").z; });
    const widest = Math.max(...stride.map(Math.abs));
    console.log(name, "seconds", anim.listSamplers()[0].getInput().getMax([])[0].toFixed(3), "stride", widest.toFixed(2));
    for (let f = 0; f < count; f++) {
      const local = read(f);
      const yawOf = (now, side) => { const d = where(now, `Left${side}`).clone().sub(where(now, `Right${side}`)); return Math.atan2(-d.z, d.x); };
      let now = posed(local);
      // Chest turns against the hips only a little.
      const wrung = yawOf(now, "Arm") - yawOf(now, "UpLeg");
      turnWorld(local, bone("Spine"), turnY(-Math.atan2(Math.sin(wrung), Math.cos(wrung)) * (1 - twist)));
      // Trunk at a steady forward lean, not tipped to either side.
      now = posed(local);
      const trunk = where(now, "Neck").clone().sub(where(now, "Hips")).normalize();
      const wanted = v(trunk.x * 0.3, Math.cos(lean), Math.sin(lean)).normalize();
      turnWorld(local, bone("Spine"), new Quaternion().setFromUnitVectors(trunk, wanted));
      // Eyes on the road.
      now = posed(local);
      const head = where(now, "Head").clone().sub(where(now, "Neck")).normalize();
      turnWorld(local, bone("Neck"), new Quaternion().setFromUnitVectors(head, v(0, Math.cos(0.18), Math.sin(0.18))));
      if (arms) {
        // Each arm drives against its own leg; fists stay as modelled on the forearm.
        const s = stride[f] / widest;
        for (const [side, sign, back] of [["Left", 1, (1 + s) / 2], ["Right", -1, (1 - s) / 2]]) {
          const shoulder = posed(local).get(bone(`${side}Arm`)).p;
          const goal = shoulder.clone().add(v(sign * (0.13 + 0.04 * back), -(0.62 - 0.12 * back) * armLength, 0.3 - 0.6 * back));
          local.get(bone(`${side}Hand`)).r = trs(bone(`${side}Hand`)).r;
          twoBone(local, [`${side}Arm`, `${side}ForeArm`, `${side}Hand`], goal, v(sign * 0.7, 0.1, -1));
        }
      }
      for (const { node, path, a } of tracks) {
        if (path === "rotation") local.get(node).r.toArray(a, f * 4);
        else local.get(node).t.toArray(a, f * 3);
      }
    }
    for (const c of anim.listChannels()) {
      const t = tracks.find((t) => t.node === c.getTargetNode() && t.path === c.getTargetPath());
      c.getSampler().getOutput().setArray(t.a);
    }
  }
  // Keep the captured unarmed run as a coherent full-body clip.
  // Re-solving its hands independently destroys its shoulder/elbow timing.
  // Sword drawn: the captured two-handed carry stays.
  rework("run", { twist: 0.5, lean: 0.3, arms: false });
}

/**
 * The source model is slight (thin legs and arms, narrow chest): thicken it about its own bones.
 * Joints stay put, so clips, reach, grip and hit boxes are untouched. [sideways, front-to-back]
 */
const BUILD = {
  Spine: [1.12, 1.1], Spine1: [1.18, 1.14], Spine2: [1.2, 1.16], Neck: [1.22, 1.22],
  LeftShoulder: [1.1, 1.18], RightShoulder: [1.1, 1.18],
  LeftArm: [1.3, 1.3], RightArm: [1.3, 1.3], LeftForeArm: [1.22, 1.22], RightForeArm: [1.22, 1.22],
  LeftHand: [1.1, 1.1], RightHand: [1.1, 1.1],
  LeftUpLeg: [1.2, 1.2], RightUpLeg: [1.2, 1.2], LeftLeg: [1.2, 1.2], RightLeg: [1.2, 1.2],
};
function thicken() {
  const skinNode = dst.getRoot().listNodes().find((n) => n.getSkin() && n.getMesh());
  const skin = skinNode.getSkin();
  const ibm = skin.getInverseBindMatrices();
  const list = skin.listJoints();
  const names = list.map((j) => clean(j.getName()));
  const bind = list.map((_, i) => new Vector3().setFromMatrixPosition(new Matrix4().fromArray(ibm.getElement(i, [])).invert()));
  const at = (n) => bind[names.indexOf(n)];
  const side = at("LeftArm").clone().sub(at("RightArm")).normalize();
  const segs = names.map((n, i) => {
    const f = BUILD[n], child = AIM[n];
    return f && child && names.includes(child) ? { a: bind[i], ab: at(child).clone().sub(bind[i]), f } : null;
  });
  const done = new Set();
  for (const mesh of dst.getRoot().listMeshes())
    for (const prim of mesh.listPrimitives()) {
      const pos = prim.getAttribute("POSITION");
      if (done.has(pos)) continue;
      done.add(pos);
      const ji = prim.getAttribute("JOINTS_0"), jw = prim.getAttribute("WEIGHTS_0");
      const p = new Vector3(), move = new Vector3(), r = new Vector3();
      for (let v = 0; v < pos.getCount(); v++) {
        p.fromArray(pos.getElement(v, []));
        const joints = ji.getElement(v, []), weights = jw.getElement(v, []);
        const total = weights.reduce((s, w) => s + w, 0) || 1;
        move.set(0, 0, 0);
        joints.forEach((j, k) => {
          const g = segs[j];
          if (!g || !weights[k]) return;
          const u = Math.min(1, Math.max(0, r.copy(p).sub(g.a).dot(g.ab) / g.ab.lengthSq()));
          r.copy(p).sub(g.a).addScaledVector(g.ab, -u);
          const lateral = r.dot(side);
          r.multiplyScalar(g.f[1] - 1).addScaledVector(side, lateral * (g.f[0] - g.f[1]));
          move.addScaledVector(r, weights[k] / total);
        });
        pos.setElement(v, p.add(move).toArray());
      }
    }
}
if (GRAB3D) thicken();

// The borrowed sword run is not a closed cycle (its arm endpoints differed by ~21 degrees).
// Close the final 120 ms before twist factoring so neither hand jumps on every stride.
if (!BOSS) {
  const run = dst.getRoot().listAnimations().find(a => a.getName() === "run");
  for (const channel of run?.listChannels() ?? []) {
    const sampler = channel.getSampler(), times = sampler.getInput(), output = sampler.getOutput();
    const values = output.getArray().slice(), duration = times.getScalar(times.getCount() - 1);
    const size = output.getElementSize(), first = output.getElement(0, []), last = output.getElement(output.getCount() - 1, []);
    for (let i = 0; i < output.getCount(); i++) {
      const x = Math.max(0, Math.min(1, (times.getScalar(i) - duration + 0.12) / 0.12));
      const weight = x * x * (3 - 2 * x);
      if (channel.getTargetPath() === "rotation") {
        const correction = new Quaternion(...first).multiply(new Quaternion(...last).invert());
        const delta = new Quaternion().slerp(correction, weight);
        new Quaternion().fromArray(values, i * 4).premultiply(delta).normalize().toArray(values, i * 4);
      } else if (channel.getTargetPath() === "translation") {
        for (let k = 0; k < size; k++) values[i * size + k] += (first[k] - last[k]) * weight;
      }
    }
    output.setArray(values);
  }
}


// Preserve supplied hero topology and retain a higher-detail, wrapped boss surface.
// The unrigged multi-million-triangle scans use a 300k gameplay mesh.
const tris = () => dst.getRoot().listMeshes().flatMap((m) => m.listPrimitives()).reduce((s, p) => s + p.getIndices().getCount() / 3, 0);
const before = tris();
await dst.transform(dedup(), prune(), weld(), simplify({ simplifier: MeshoptSimplifier, ratio: Math.min(1, 300000 / before), error: 0.002 }), resample({ tolerance: 1e-4 }));
if (process.argv.includes("--compact-textures")) for (const t of dst.getRoot().listTextures()) await compressTexture(t, { encoder: sharp, targetFormat: "webp", resize: [4096, 4096], quality: 90 });
await dst.transform(prune(), meshopt({ encoder: MeshoptEncoder, level: "medium" }));

/* A hand can only roll so far on its forearm. Whatever a clip asks beyond that turns the forearm
   instead, about its own length, so the hand and the sword stay exactly where they were. */
function unroll(keep) {
  for (const anim of dst.getRoot().listAnimations()) {
    const out = (name) => anim.listChannels().find((c) => c.getTargetNode() === tj.get(name) && c.getTargetPath() === "rotation")?.getSampler().getOutput();
    for (const side of ["Left", "Right"]) {
      const fore = out(`${side}ForeArm`), hand = out(`${side}Hand`);
      if (!fore || !hand) continue;
      const node = tj.get(`${side}Hand`);
      const rest = trs(node).r, axis = trs(node).t.normalize();
      const f = fore.getArray(), h = hand.getArray();
      for (let i = 0; i < hand.getCount(); i++) {
        const q = new Quaternion().fromArray(h, i * 4);
        const d = q.clone().multiply(rest.clone().invert());
        const sign = d.w < 0 ? -1 : 1;
        const roll = 2 * Math.atan2(sign * (d.x * axis.x + d.y * axis.y + d.z * axis.z), sign * d.w);
        const excess = roll - Math.min(keep, Math.max(-keep, roll));
        if (!excess) continue;
        const turn = new Quaternion().setFromAxisAngle(axis, excess);
        new Quaternion().fromArray(f, i * 4).multiply(turn).toArray(f, i * 4);
        turn.invert().multiply(q).toArray(h, i * 4);
      }
    }
  }
}
unroll(0.55);
addForearmTwists(dst, clean);
if (!BOSS) commanderMotion(dst);
if (textureSource) await restoreSourceTextures(io, dst, textureSource);

await io.write(outPath, dst);
console.log(`triangles ${before} -> ${tris()}, clips ${dst.getRoot().listAnimations().length}`);
