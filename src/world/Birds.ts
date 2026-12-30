/**
 * Flocks of birds far off, black against the sky: loose skeins that wheel slowly round the horizon.
 * One instanced mesh; the wingbeat is in the vertex shader.
 */
import * as THREE from "three";
import { rng } from "../core/math";

/** A silhouette about 2 m across, flying toward +z. `span` is how far out a vertex is along a wing. */
function birdGeometry(): THREE.BufferGeometry {
  const pos: number[] = [];
  const span: number[] = [];
  const tri = (...v: [number, number][]) => {
    for (const [x, z] of v) {
      pos.push(x, 0, z);
      span.push(Math.min(1, Math.max(0, Math.abs(x) - 0.08)));
    }
  };
  // Body and tail.
  tri([0, 0.45], [0.09, 0], [-0.09, 0]);
  tri([0.09, 0], [0, -0.3], [-0.09, 0]);
  tri([0, -0.22], [0.14, -0.48], [-0.14, -0.48]);
  // Swept, pointed wings.
  for (const s of [-1, 1]) {
    tri([0.07 * s, 0.14], [0.55 * s, 0.16], [0.07 * s, -0.12]);
    tri([0.55 * s, 0.16], [0.52 * s, -0.08], [0.07 * s, -0.12]);
    tri([0.55 * s, 0.16], [1.1 * s, -0.14], [0.52 * s, -0.08]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("aSpan", new THREE.Float32BufferAttribute(span, 1));
  return g;
}

interface Skein {
  radius: number;
  height: number;
  speed: number;
  start: number;
}

interface Bird {
  skein: Skein;
  back: number;
  side: number;
  rise: number;
  scale: number;
}

export class Birds {
  readonly mesh: THREE.InstancedMesh;
  private readonly birds: Bird[] = [];
  private readonly time = { value: 0 };
  private readonly mat: THREE.MeshBasicMaterial;
  private readonly dummy = new THREE.Object3D();
  private t = 0;

  constructor() {
    const R = rng(41);
    const skeins: Skein[] = [
      { radius: 210, height: 44, speed: 0.022, start: 2.75 },
      { radius: 260, height: 66, speed: -0.016, start: 3.7 },
      { radius: 235, height: 38, speed: 0.018, start: 0.9 },
      { radius: 290, height: 58, speed: -0.014, start: 5.3 },
    ];
    for (const [i, skein] of skeins.entries()) {
      for (let n = 0; n < 17 - i * 2; n++) {
        // A ragged cloud of birds, not a drill formation.
        this.birds.push({ skein, back: R() * 34, side: (R() - 0.5) * 26, rise: (R() - 0.5) * 12, scale: 2.3 + R() * 1.4 });
      }
    }
    const geo = birdGeometry();
    geo.setAttribute("aPhase", new THREE.InstancedBufferAttribute(new Float32Array(this.birds.map(() => R() * 6.283)), 1));
    this.mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, fog: false });
    this.mat.onBeforeCompile = (sh) => {
      sh.uniforms.uFlap = this.time;
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float aSpan;\nattribute float aPhase;\nuniform float uFlap;").replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        // Slow beats with a glide between them; the tips lag the shoulders.
        float beat = smoothstep(-0.35, 0.35, sin(uFlap * 0.55 + aPhase));
        transformed.y += sin(uFlap * 4.6 + aPhase - aSpan * 1.3) * (0.18 + 0.42 * beat) * aSpan + 0.08 * aSpan;`,
      );
    };
    this.mesh = new THREE.InstancedMesh(geo, this.mat, this.birds.length);
    this.mesh.frustumCulled = false;
  }

  /** `light` is 0 (night) to 1 (full day). */
  update(dt: number, light: number): void {
    this.t += dt;
    this.time.value = this.t;
    // Near black, lifted a touch by day so they sit in the haze rather than on top of it.
    this.mat.color.setRGB(0.004, 0.005, 0.008).multiplyScalar(1 + light * 3);
    this.birds.forEach((b, i) => {
      const dir = Math.sign(b.skein.speed);
      const a = b.skein.start + this.t * b.skein.speed - (dir * b.back) / b.skein.radius;
      const r = b.skein.radius + b.side;
      this.dummy.position.set(Math.sin(a) * r, b.skein.height + b.rise + Math.sin(this.t * 0.4 + i) * 1.5, Math.cos(a) * r);
      this.dummy.rotation.set(0, a + dir * (Math.PI / 2), -dir * 0.08);
      this.dummy.scale.setScalar(b.scale);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
