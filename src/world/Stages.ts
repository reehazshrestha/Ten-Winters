import { registerAssetTextures } from "../render/assetQuality";
/**
 * Where a fight happens. The story walks Ren from the shut gate, up the bamboo way, to the roof of
 * the keep; "keep" is the original rooftop (also used by duel mode). The other two stand the same
 * snow floor on open ground and ring it with pieces built in Blender (tools/blender/sets.py).
 */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { rng } from "../core/math";
import { grime } from "./grime";
import { snowify } from "./materials";
import { pine } from "./trees";

export type StageId = "keep" | "gate" | "grove" | "court";

/** The story's places stand in one line, this far apart (towards -z), in the order they are walked. */
export const SPACING = 40;
const ROAD: StageId[] = ["gate", "grove", "court"];

/** Position x, z, yaw, scale x, y, z. */
type Spot = [number, number, number, number?, number?, number?];

const SNOWY: Record<string, number> = { maple_leaves: 0.15, stone: 0.6, kawara: 0.45, wood_dark: 0.5, pine_needles: 0.7 };
const HALF = 13.4;
const BACK = -13.8;
const FRONT = 14;

/** Wall segments covering a straight run from a to b (each piece is 4 m long). */
function run(a: [number, number], b: [number, number], height: number): Spot[] {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const n = Math.max(1, Math.round(len / 4));
  const yaw = -Math.atan2(b[1] - a[1], b[0] - a[0]);
  return Array.from({ length: n }, (_, i): Spot => {
    const t = (i + 0.5) / n;
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, yaw, len / n / 4, height, 1];
  });
}

/** Trees or clumps scattered in the band outside the fighting square. */
function ring(count: number, seed: number, from: number, to: number, minScale: number, maxScale: number, gapBack = 0): Spot[] {
  const R = rng(seed);
  const out: Spot[] = [];
  while (out.length < count) {
    const x = (R() * 2 - 1) * to;
    const z = (R() * 2 - 1) * to;
    if (Math.max(Math.abs(x), Math.abs(z)) < from) continue;
    // Nothing may stand in the neighbouring places or on the road to them.
    if (Math.abs(x) < 15 && Math.abs(z) > 22) continue;
    // Keep the road open where one place leads to the next.
    if (Math.abs(x) < gapBack) continue;
    const s = minScale + R() * (maxScale - minScale);
    out.push([x, z, R() * 6.283, s, s, s]);
  }
  return out;
}

/** Texture coordinates by projecting each face onto the plane it looks along. */
function boxUv(source: THREE.BufferGeometry, metres: number): THREE.BufferGeometry {
  const geo = source.index ? source.toNonIndexed() : source.clone();
  const p = geo.getAttribute("position");
  const uv = new Float32Array(p.count * 2);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(p, i + 1);
    c.fromBufferAttribute(p, i + 2);
    n.subVectors(b, a).cross(c.clone().sub(a));
    const [x, y, z] = [Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)];
    [a, b, c].forEach((v, k) => {
      uv[(i + k) * 2] = (x > y && x > z ? v.z : v.x) / metres;
      uv[(i + k) * 2 + 1] = (y > x && y > z ? v.z : v.y) / metres;
    });
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return geo;
}

/** Pieces down both sides of the road beyond a place's near edge. */
function roadside(count: number, seed: number, from: number, to: number, x: number, even = false): Spot[] {
  const R = rng(seed);
  return Array.from({ length: count }, (_, i): Spot => {
    const side = i % 2 ? 1 : -1;
    const row = Math.floor(i / 2) / Math.max(1, count / 2 - 1);
    const s = even ? 1 : 0.85 + R() * 0.4;
    return [side * (x + (even ? 0 : R() * 1.6)), from + row * (to - from), even ? 0 : R() * 6.283, s, s, s];
  });
}

export class Stages {
  readonly group = new THREE.Group();
  private stages = new Map<StageId, THREE.Group>();
  private doors = new Map<StageId, THREE.Object3D[]>();
  private glows: THREE.MeshStandardMaterial[] = [];

  async load(url: string, lanternSpots: THREE.Vector3[], textured: Map<string, THREE.MeshStandardMaterial>): Promise<void> {
    const gltf = await new GLTFLoader().loadAsync(url);
    const done = new Set<THREE.Material>();
    gltf.scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      // Scanned stone, plaster, timber and tile from the rooftop, mapped a metre and a half to a tile.
      const scanned = textured.get((mesh.material as THREE.Material).name);
      if (scanned && (mesh.material as THREE.Material).name !== "window") {
        mesh.geometry = boxUv(mesh.geometry, 1.5);
        mesh.material = scanned;
        return;
      }
      const m = mesh.material as THREE.MeshStandardMaterial;
      if (done.has(m)) return;
      done.add(m);
      if (m.name === "window") {
        m.emissive.set(0xff7a2a);
        m.emissiveIntensity = 2.2;
        this.glows.push(m);
        return;
      }
      if (m.name === "pine_needles" || m.name === "maple_leaves") m.side = THREE.DoubleSide;
      grime(m, 0.75, m.name === "iron" ? 0.8 : 0.2, 0.5);
      if (SNOWY[m.name]) snowify(m, { amount: SNOWY[m.name], scale: 0.5 });
    });

    // The pines are built here, with painted needle sprays, in place of the modelled cones.
    const painted = new THREE.Group();
    painted.name = "pine";
    for (const [geo, mat] of pine()) painted.add(new THREE.Mesh(geo, mat));
    // The gate and its two doors are their own model (tools/blender/gate.py).
    const gateModel = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(new URL("gate.glb", new URL(url, document.baseURI)).href);
    registerAssetTextures(gateModel.scene);
    const own = new Set(["gatehouse", "door_l", "door_r"]);
    const piece = (name: string) => (name === "pine" ? painted : (own.has(name) ? gateModel.scene : gltf.scene).getObjectByName(name)!);
    /** One instanced mesh per material of a piece, however many times it stands in the stage. */
    const place = (into: THREE.Group, name: string, spots: Spot[], shadows = false) => {
      const src = piece(name);
      src.updateMatrixWorld(true);
      const dummy = new THREE.Object3D();
      src.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        const inst = new THREE.InstancedMesh(mesh.geometry, mesh.material, spots.length);
        spots.forEach(([x, z, yaw, sx = 1, sy = 1, sz = 1], i) => {
          dummy.position.set(x, 0, z);
          dummy.rotation.set(0, yaw, 0);
          dummy.scale.set(sx, sy, sz);
          dummy.updateMatrix();
          inst.setMatrixAt(i, dummy.matrix.clone().multiply(mesh.matrixWorld));
        });
        inst.castShadow = shadows;
        inst.receiveShadow = true;
        inst.computeBoundingSphere();
        into.add(inst);
      });
    };

    const ground = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.6, 0.66, 0.78), roughness: 0.92 });
    snowify(ground, { amount: 1, scale: 0.35, color: ground.color, glitter: 0.6 });
    const snow = textured.get("snow");
    if (snow) {
      for (const k of ["map", "normalMap", "roughnessMap"] as const) {
        const t = snow[k]?.clone();
        if (!t) continue;
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.repeat.set(160, 160);
        ground[k] = t;
      }
    }
    const roadSnow = ground.clone();
    snowify(roadSnow, { amount: 1, scale: 0.35, color: ground.color, glitter: 0.6 });
    if (snow) {
      for (const k of ["map", "normalMap", "roughnessMap"] as const) {
        const t = ground[k]?.clone();
        if (!t) continue;
        t.repeat.set(10, 40);
        roadSnow[k] = t;
      }
    }
    // One road under all the places. Its length and tiling are whole multiples of SPACING, so
    // nothing visibly moves when the world is re-centred.
    this.path = new THREE.Mesh(new THREE.PlaneGeometry(40, 160).rotateX(-Math.PI / 2), roadSnow);
    this.path.position.y = -0.012;
    this.path.receiveShadow = true;
    // A paved way down the middle of the snow (a child, so it stretches with the road).
    const paving = textured.get("stone");
    if (paving) {
      const slab = paving.clone();
      for (const k of ["map", "normalMap", "roughnessMap"] as const) {
        const tx = paving[k]?.clone();
        if (!tx) continue;
        tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
        tx.repeat.set(1, 40);
        slab[k] = tx;
      }
      slab.color.setRGB(0.75, 0.78, 0.86);
      snowify(slab, { amount: 0.45, scale: 0.6, patch: 1.6 });
      const way = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 160).rotateX(-Math.PI / 2), slab);
      way.position.y = 0.008;
      way.receiveShadow = true;
      this.path.add(way);
    }
    this.path.visible = false;
    this.group.add(this.path);
    const toros: Spot[] = lanternSpots.map((p) => [Math.abs(p.x) < 3.6 ? (p.x < 0 ? -3.6 : 3.6) : p.x, p.z, 0]);
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(600, 600).rotateX(-Math.PI / 2), ground);
    this.floor.position.y = -0.16;
    this.floor.receiveShadow = true;
    this.floor.visible = false;
    this.group.add(this.floor);
    const stage = (id: StageId, grounded = true): THREE.Group => {
      const g = new THREE.Group();
      g.name = `stage_${id}`;
      g.visible = false;
      if (grounded) place(g, "toro", toros, true);
      this.stages.set(id, g);
      this.group.add(g);
      return g;
    };
    /** A gatehouse across the far side of a place, with doors that can swing. */
    const gateway = (into: THREE.Group, id: StageId) => {
      place(into, "gatehouse", [[0, BACK, 0]], true);
      const doors = ["door_l", "door_r"].map((name) => {
        const door = piece(name).clone();
        door.position.z += BACK;
        door.traverse((o) => {
          o.castShadow = o.receiveShadow = true;
        });
        into.add(door);
        return door;
      });
      this.doors.set(id, doors);
      place(into, "wall", [...run([-HALF, BACK], [-5.3, BACK], 1.5), ...run([5.3, BACK], [HALF, BACK], 1.5)], true);
    };

    // The roof of the keep gets a low parapet all round, under the sight line to the mountains.
    const keep = stage("keep", false);
    place(
      keep,
      "wall",
      [
        ...run([-HALF, BACK], [HALF, BACK], 0.8),
        ...run([HALF, BACK], [HALF, FRONT], 0.8),
        ...run([HALF, FRONT], [-HALF, FRONT], 0.8),
        ...run([-HALF, FRONT], [-HALF, BACK], 0.8),
      ],
      true,
    );

    const gate = stage("gate");
    gateway(gate, "gate");
    place(
      gate,
      "wall",
      [
        ...run([HALF, BACK], [HALF, FRONT], 1.35),
        // A gap in the near wall: the road in.
        ...run([HALF, FRONT], [3.4, FRONT], 1.35),
        ...run([-3.4, FRONT], [-HALF, FRONT], 1.35),
        ...run([-HALF, FRONT], [-HALF, BACK], 1.35),
      ],
      true,
    );
    place(gate, "pine", ring(46, 5, 17, 42, 0.8, 1.5, 7));
    place(gate, "rock", roadside(14, 8, 16, 34, 4), true);
    place(gate, "maple", roadside(8, 17, 16, 34, 5.4), true);
    place(gate, "toro", roadside(10, 1, 16, 32, 3.3, true), true);

    const grove = stage("grove");
    gateway(grove, "grove");
    place(grove, "torii", [[0, 15.5, 0], [0, 19.5, 0, 1.05, 1.05, 1]], true);
    place(grove, "maple", roadside(8, 3, 14.5, 23, 4.8), true);
    place(grove, "rock", ring(40, 21, 14.4, 20, 0.6, 1.5, 3.6), true);
    place(grove, "bamboo", ring(90, 9, 14, 21, 0.9, 1.3, 6));
    place(grove, "pine", ring(70, 13, 21, 44, 1, 1.8, 6));

    // The foot of the keep: walled, its great door shut behind the general.
    const court = stage("court");
    gateway(court, "court");
    place(
      court,
      "wall",
      [
        ...run([HALF, BACK], [HALF, FRONT], 1.5),
        ...run([HALF, FRONT], [3.4, FRONT], 1.5),
        ...run([-3.4, FRONT], [-HALF, FRONT], 1.5),
        ...run([-HALF, FRONT], [-HALF, BACK], 1.5),
      ],
      true,
    );
    place(court, "toro", roadside(6, 2, 16, 24, 3.3, true), true);
    place(court, "maple", ring(16, 31, 15, 20, 0.9, 1.3, 7), true);
    place(court, "pine", ring(50, 37, 20, 44, 1, 1.7, 8));
  }

  private floor: THREE.Mesh | null = null;
  private path: THREE.Mesh | null = null;
  private current: StageId = "keep";

  /**
   * Puts `id` at the centre. On the ground every place of the road stands at its own distance from
   * it, so what is ahead and behind is really there; the gates already passed stand open. "keep"
   * is the rooftop by itself (duel mode).
   */
  show(id: StageId): void {
    this.current = id;
    const at = ROAD.indexOf(id);
    for (const [name, g] of this.stages) {
      const i = ROAD.indexOf(name);
      g.visible = at < 0 ? name === id : i >= 0;
      g.position.z = at < 0 || i < 0 ? 0 : (at - i) * SPACING;
      this.openGate(i < at ? 1 : 0, name);
    }
    if (this.floor) this.floor.visible = at >= 0;
    if (this.path) {
      this.path.visible = at >= 0;
      // 160 m long, from the start of the first road past the last door.
      this.path.position.z = -30 + Math.max(0, at) * SPACING;
    }
  }

  /** 0 shut, 1 standing open. */
  openGate(t: number, id: StageId = this.current): void {
    const a = THREE.MathUtils.smoothstep(t, 0, 1) * 1.7;
    this.doors.get(id)?.forEach((d, i) => (d.rotation.y = i === 0 ? a : -a));
  }

  setLanternsOut(out: boolean): void {
    for (const m of this.glows) m.emissiveIntensity = out ? 0 : 2.2;
  }
}
