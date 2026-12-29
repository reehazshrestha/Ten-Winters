/**
 * Two depth-based effects in one image pass: screen space reflection on the wet roof (rain), and
 * camera motion blur. The pass is switched off whenever neither has anything to do, so it costs
 * nothing on a dry, still frame.
 */
import { BlendFunction, Effect, EffectAttribute } from "postprocessing";
import * as THREE from "three";

const FRAG = /* glsl */ `
uniform mat4 uViewProj;
uniform mat4 uViewProjInv;
uniform mat4 uPrevViewProj;
uniform vec3 uEye;
uniform float uWet;
uniform float uBlur;

vec3 worldAt(vec2 uv, float depth) {
  vec4 p = uViewProjInv * vec4(uv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
  return p.xyz / p.w;
}

/** March the mirrored view ray until it passes behind something on screen. */
vec4 reflection(vec3 from, vec3 dir) {
  float t = 0.12;
  float stride = 0.14;
  for (int i = 0; i < 24; i++) {
    vec3 p = from + dir * t;
    vec4 clip = uViewProj * vec4(p, 1.0);
    if (clip.w <= 0.0) break;
    vec2 q = clip.xy / clip.w * 0.5 + 0.5;
    if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) break;
    float d = readDepth(q);
    float behind = distance(uEye, p) - distance(uEye, worldAt(q, d));
    if (d < 1.0 && behind > 0.0 && behind < stride * 2.5) {
      vec2 e = smoothstep(0.0, 0.12, q) * smoothstep(0.0, 0.12, 1.0 - q);
      return vec4(texture2D(inputBuffer, q).rgb, e.x * e.y);
    }
    stride *= 1.13;
    t += stride;
  }
  return vec4(0.0);
}

void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
  vec3 c = inputColor.rgb;
  vec3 wp = worldAt(uv, depth);
  if (uBlur > 0.0 && depth < 1.0) {
    vec4 was = uPrevViewProj * vec4(wp, 1.0);
    vec2 vel = (uv - (was.xy / was.w * 0.5 + 0.5)) * uBlur;
    float len = length(vel);
    if (len > 0.0015) {
      vel *= min(len, 0.035) / len;
      for (int i = 1; i <= 6; i++) c += texture2D(inputBuffer, uv - vel * (float(i) / 6.0 - 0.5)).rgb;
      c /= 7.0;
    }
  }
  // The floor lies at height 0; everything above ankle height stays dry and unmirrored.
  if (uWet > 0.01 && depth < 1.0 && wp.y > -0.15 && wp.y < 0.06) {
    vec3 view = normalize(wp - uEye);
    vec4 r = reflection(wp, reflect(view, vec3(0.0, 1.0, 0.0)));
    float fresnel = 0.08 + 0.92 * pow(1.0 - clamp(-view.y, 0.0, 1.0), 4.0);
    c = mix(c * (1.0 - 0.25 * uWet), r.rgb, r.a * fresnel * uWet);
  }
  outputColor = vec4(c, inputColor.a);
}
`;

export class ScreenFx extends Effect {
  private readonly last = new THREE.Matrix4();
  private readonly now = new THREE.Matrix4();
  private first = true;

  constructor() {
    super("ScreenFx", FRAG, {
      attributes: EffectAttribute.DEPTH | EffectAttribute.CONVOLUTION,
      blendFunction: BlendFunction.SRC,
      uniforms: new Map<string, THREE.Uniform>([
        ["uViewProj", new THREE.Uniform(new THREE.Matrix4())],
        ["uViewProjInv", new THREE.Uniform(new THREE.Matrix4())],
        ["uPrevViewProj", new THREE.Uniform(new THREE.Matrix4())],
        ["uEye", new THREE.Uniform(new THREE.Vector3())],
        ["uWet", new THREE.Uniform(0)],
        ["uBlur", new THREE.Uniform(0)],
      ]),
    });
  }

  /** Feed this frame's camera. Returns whether the pass has any work to do. */
  track(camera: THREE.Camera, wet: number, blur: number): boolean {
    const u = (n: string) => this.uniforms.get(n)!;
    this.now.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    if (this.first) this.last.copy(this.now);
    this.first = false;
    let moved = 0;
    for (let i = 0; i < 16; i++) moved = Math.max(moved, Math.abs(this.now.elements[i] - this.last.elements[i]));
    // A cut to another camera is not motion.
    const k = moved > 0.004 && moved < 0.6 ? blur : 0;
    (u("uViewProj").value as THREE.Matrix4).copy(this.now);
    (u("uViewProjInv").value as THREE.Matrix4).copy(this.now).invert();
    (u("uPrevViewProj").value as THREE.Matrix4).copy(this.last);
    camera.getWorldPosition(u("uEye").value as THREE.Vector3);
    u("uWet").value = wet;
    u("uBlur").value = k;
    this.last.copy(this.now);
    return wet > 0.01 || k > 0;
  }
}
