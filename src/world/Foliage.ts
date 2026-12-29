/**
 * Winter growth on the roof: dead grass poking through the snow around the edges, bending with the
 * wind, and a few red maple leaves that light up when the moon is behind them.
 */
import * as THREE from "three";
import { rng } from "../core/math";
import { SUN_DIR, WIND_XZ } from "./materials";

const BLADES = 3600;
const LEAVES = 90;

export class Foliage {
  readonly group = new THREE.Group();
  private readonly time = { value: 0 };
  private readonly cam = { value: new THREE.Vector3() };
  private readonly wind = { value: 1 };

  constructor() {
    this.group.add(this.grass(), this.leaves());
  }

  update(t: number, cam: THREE.Vector3, wind: number): void {
    this.time.value = t;
    this.cam.value.copy(cam);
    this.wind.value = wind;
  }

  private grass(): THREE.InstancedMesh {
    const geo = new THREE.PlaneGeometry(0.018, 1, 1, 3);
    geo.translate(0, 0.5, 0);
    const p = geo.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (1 - p.getY(i) * 0.9));
    geo.computeVertexNormals();
    const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = this.time;
      sh.uniforms.uWind = this.wind;
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uTime; uniform float uWind;")
        .replace(
          "#include <project_vertex>",
          `vec4 wp = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
          float bend = position.y * position.y;
          float gust = sin(uTime * 2.1 + wp.x * 0.9 + wp.z * 0.7) * 0.5 + sin(uTime * 5.3 + wp.x * 3.1) * 0.2 + 0.8;
          wp.xz += vec2(${WIND_XZ.x.toFixed(3)}, ${WIND_XZ.y.toFixed(3)}) * bend * gust * 0.07 * uWind;
          vec4 mvPosition = viewMatrix * wp;
          gl_Position = projectionMatrix * mvPosition;`,
        );
    };
    const mesh = new THREE.InstancedMesh(geo, mat, BLADES);
    const R = rng(23);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const color = new THREE.Color();
    let cx = 0;
    let cz = 0;
    for (let i = 0; i < BLADES; i++) {
      // Tufts of about a dozen blades, mostly near the edges so the duelling floor stays clear.
      if (i % 12 === 0) {
        const edge = R() < 0.85;
        const along = (R() - 0.5) * 22;
        const out = edge ? 7.6 + R() * 3.4 : R() * 7;
        const side = Math.floor(R() * 4);
        cx = side < 2 ? along : (side === 2 ? -out : out);
        cz = side < 2 ? (side === 0 ? -out : out) : along;
      }
      const x = cx + (R() - 0.5) * 0.22;
      const z = cz + (R() - 0.5) * 0.22;
      e.set((R() - 0.5) * 0.7, R() * Math.PI, (R() - 0.5) * 0.7);
      m.compose(new THREE.Vector3(x, -0.02, z), q.setFromEuler(e), new THREE.Vector3(1, 0.1 + R() * 0.2, 1));
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, color.setRGB(0.34 + R() * 0.2, 0.25 + R() * 0.13, 0.1 + R() * 0.06));
    }
    mesh.receiveShadow = true;
    return mesh;
  }

  private leaves(): THREE.InstancedMesh {
    const shape = new THREE.Shape();
    // Five-pointed maple outline.
    for (let i = 0; i <= 10; i++) {
      const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
      const r = i % 2 ? 0.02 : 0.055;
      if (i) shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      else shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    const geo = new THREE.ShapeGeometry(shape);
    const seeds = new Float32Array(LEAVES * 4);
    const R = rng(31);
    for (let i = 0; i < seeds.length; i++) seeds[i] = R();
    geo.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 4));
    const mat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { uTime: this.time, uCam: this.cam, uSun: { value: SUN_DIR.clone() } },
      vertexShader: /* glsl */ `
        attribute vec4 aSeed; uniform float uTime; uniform vec3 uCam;
        varying vec3 vWorld; varying float vHue;
        mat3 rot(vec3 a, float t) { float c = cos(t), s = sin(t), o = 1.0 - c;
          return mat3(o*a.x*a.x+c, o*a.x*a.y+a.z*s, o*a.z*a.x-a.y*s, o*a.x*a.y-a.z*s, o*a.y*a.y+c, o*a.y*a.z+a.x*s, o*a.z*a.x+a.y*s, o*a.y*a.z-a.x*s, o*a.z*a.z+c); }
        void main() {
          vec3 box = vec3(22.0, 7.0, 22.0);
          vec3 p = aSeed.xyz * box;
          p.x -= uTime * (0.8 + aSeed.w);
          p.z += uTime * 0.35 + sin(uTime * 0.9 + aSeed.w * 30.0) * 0.6;
          p.y -= uTime * (0.35 + aSeed.w * 0.3) - sin(uTime * 1.6 + aSeed.w * 20.0) * 0.2;
          vec3 origin = vec3(uCam.x - 11.0, -0.1, uCam.z - 11.0);
          p = mod(p - origin, box) + origin;
          vec3 axis = normalize(aSeed.zxy - 0.5);
          vec4 w = vec4(rot(axis, uTime * (1.5 + aSeed.w * 2.0)) * position + p, 1.0);
          vWorld = w.xyz; vHue = aSeed.w;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uSun; varying vec3 vWorld; varying float vHue;
        void main() {
          vec3 leaf = mix(vec3(0.3, 0.015, 0.02), vec3(0.55, 0.14, 0.02), vHue);
          // Thin leaves pass light: bright when the eye looks toward the moon through them.
          float through = pow(max(dot(normalize(vWorld - cameraPosition), uSun), 0.0), 3.0);
          gl_FragColor = vec4(leaf * (0.45 + through * 2.6), 1.0);
        }`,
    });
    const mesh = new THREE.InstancedMesh(geo, mat, LEAVES);
    for (let i = 0; i < LEAVES; i++) mesh.setMatrixAt(i, new THREE.Matrix4());
    mesh.frustumCulled = false;
    return mesh;
  }
}
