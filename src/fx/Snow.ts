/**
 * Falling snow: GPU-animated points in a box that wraps around the camera, driven hard by the
 * blizzard. Flakes toward the moon forward-scatter into silver glints, the rest stay steel blue.
 */
import * as THREE from "three";
import { rng } from "../core/math";
import { SUN_DIR } from "../world/materials";

export class Snow {
  readonly points: THREE.Points;
  private readonly mat: THREE.ShaderMaterial;

  constructor(count = 9000) {
    const R = rng(42);
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = R() * 60;
      pos[i * 3 + 1] = R() * 26;
      pos[i * 3 + 2] = R() * 60;
      seed[i] = R();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uCam: { value: new THREE.Vector3() },
        uWind: { value: new THREE.Vector3(-1.4, 0, 0.6) },
        uSun: { value: SUN_DIR.clone() },
        uScale: { value: 600 },
        uFall: { value: 1 },
        uStreak: { value: 0 },
      },
      vertexShader: /* glsl */ `
        attribute float aSeed;
        uniform float uTime; uniform vec3 uCam; uniform vec3 uWind; uniform float uScale; uniform vec3 uSun; uniform float uFall; uniform float uStreak;
        varying float vA; varying float vGlint;
        void main() {
          vec3 box = vec3(60.0, 26.0, 60.0);
          vec3 p = position;
          float fall = (0.7 + aSeed * 0.9) * uFall;
          p += uWind * uTime * (0.6 + aSeed * 0.6);
          p.y -= uTime * fall;
          p.x += sin(uTime * (0.8 + aSeed) + aSeed * 40.0) * 0.4;
          p.z += cos(uTime * (0.6 + aSeed * 0.7) + aSeed * 23.0) * 0.4;
          vec3 origin = uCam - box * 0.5;
          origin.y = uCam.y - 10.0;
          p = mod(p - origin, box) + origin;
          vec4 mv = viewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          float size = 0.028 + aSeed * 0.035;
          gl_PointSize = clamp(size * (1.0 + uStreak * 3.5) * uScale / -mv.z, 1.0, 14.0 + uStreak * 34.0);
          vec3 d = normalize(p - cameraPosition);
          vGlint = pow(max(dot(d, uSun), 0.0), 5.0);
          float dist = -mv.z;
          vA = smoothstep(0.3, 1.2, dist) * (1.0 - smoothstep(22.0, 32.0, dist));
        }`,
      fragmentShader: /* glsl */ `
        uniform float uStreak; varying float vA; varying float vGlint;
        void main() {
          vec2 c = gl_PointCoord - 0.5;
          float d = length(c * vec2(1.0 + uStreak * 11.0, 1.0));
          float a = (1.0 - smoothstep(0.1, 0.5, d)) * vA;
          vec3 col = mix(vec3(0.36, 0.42, 0.56), vec3(2.6, 2.8, 3.2), vGlint);
          gl_FragColor = vec4(col * a, a * 0.9);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 6;
  }

  /** Rain: fast, thin vertical streaks. The clock is integrated so a change of speed never jumps. */
  precipitate(fall: number, streak: number): void {
    this.mat.uniforms.uFall.value = fall;
    this.mat.uniforms.uStreak.value = streak;
  }

  update(t: number, cam: THREE.Vector3, wind: number, viewportH: number): void {
    this.mat.uniforms.uTime.value = t;
    this.mat.uniforms.uCam.value.copy(cam);
    this.mat.uniforms.uWind.value.set(-2.6 - wind * 4.2, 0, 1.2 + wind * 1.9);
    this.mat.uniforms.uScale.value = viewportH * 0.9;
  }
}

/** A few plum petals drifting through the duel: the one warm thing in the snow. */
export class Petals {
  readonly points: THREE.Points;
  private readonly mat: THREE.ShaderMaterial;

  constructor(count = 320) {
    const R = rng(7);
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = R() * 28;
      pos[i * 3 + 1] = R() * 9;
      pos[i * 3 + 2] = R() * 28;
      seed[i] = R();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uScale: { value: 600 } },
      vertexShader: /* glsl */ `
        attribute float aSeed;
        uniform float uTime; uniform vec3 uCam; uniform float uScale;
        varying float vA; varying float vSpin; varying float vFlip;
        void main() {
          vec3 box = vec3(28.0, 9.0, 28.0);
          vec3 p = position;
          p.x -= uTime * (0.7 + aSeed * 0.8);
          p.z += uTime * (0.3 + aSeed * 0.3) + sin(uTime * 1.1 + aSeed * 31.0) * 0.5;
          p.y += -uTime * (0.28 + aSeed * 0.25) + sin(uTime * 1.7 + aSeed * 17.0) * 0.25;
          vec3 origin = vec3(uCam.x - box.x * 0.5, -0.2, uCam.z - box.z * 0.5);
          p = mod(p - origin, box) + origin;
          vec4 mv = viewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp((0.075 + aSeed * 0.04) * uScale / -mv.z, 2.0, 26.0);
          vSpin = uTime * (1.0 + aSeed * 2.0) + aSeed * 40.0;
          vFlip = 0.25 + 0.75 * abs(sin(uTime * (1.3 + aSeed) + aSeed * 9.0));
          vA = smoothstep(0.6, 2.0, -mv.z) * (1.0 - smoothstep(16.0, 24.0, -mv.z));
        }`,
      fragmentShader: /* glsl */ `
        varying float vA; varying float vSpin; varying float vFlip;
        void main() {
          vec2 c = gl_PointCoord - 0.5;
          c = mat2(cos(vSpin), -sin(vSpin), sin(vSpin), cos(vSpin)) * c;
          float d = length(c / vec2(0.48, 0.3 * vFlip));
          if (d > 1.0 || vA <= 0.0) discard;
          vec3 col = mix(vec3(0.95, 0.42, 0.48), vec3(0.62, 0.08, 0.14), d);
          gl_FragColor = vec4(col, vA * 0.85);
        }`,
      transparent: true,
      depthWrite: false,
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 6;
  }

  update(t: number, cam: THREE.Vector3, viewportH: number): void {
    this.mat.uniforms.uTime.value = t;
    this.mat.uniforms.uCam.value.copy(cam);
    this.mat.uniforms.uScale.value = viewportH * 0.9;
  }
}
