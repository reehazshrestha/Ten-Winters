/**
 * Wear: dirt blotches, scratches and rust, so steel, lacquer and stone read as used rather than new.
 * Sampled in texture space, which stays put on skinned bodies.
 */
import { rng } from "../core/math";
import * as THREE from "three";

/** 256 x 256 tiling random values for the wear shader. */
const NOISE = (() => {
  const R = rng(9);
  const data = new Uint8Array(256 * 256);
  for (let i = 0; i < data.length; i++) data[i] = Math.floor(R() * 256);
  const t = new THREE.DataTexture(data, 256, 256, THREE.RedFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
})();

export function grime<T extends THREE.MeshStandardMaterial>(mat: T, dirt: number, rust: number, scale = 1): T {
  if (mat.userData.grime) return mat;
  mat.userData.grime = true;
  const prev = mat.onBeforeCompile;
  const key = mat.customProgramCacheKey?.bind(mat);
  mat.onBeforeCompile = (sh, r) => {
    prev?.call(mat, sh, r);
    sh.uniforms.uGrime = { value: NOISE };
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vGrimeUv;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvGrimeUv = uv;");
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec2 vGrimeUv;
        uniform sampler2D uGrime;
        // Value noise from a lookup: one fetch in place of four hashes, on most of the screen.
        float grN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return textureLod(uGrime, (i + f + 0.5) / 256.0, 0.0).r; }
        float grF(vec2 p) { return grN(p) * 0.55 + grN(p * 2.7) * 0.3 + grN(p * 7.3) * 0.15; }
        float grRust = 0.0;
        float grDirt = 0.0;`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        {
          vec2 gu = vGrimeUv * ${(scale * 14).toFixed(2)};
          grDirt = smoothstep(0.42, 0.72, grF(gu)) * ${dirt.toFixed(3)};
          grRust = smoothstep(0.52, 0.7, grF(gu * 1.7 + 19.0) + (grN(gu * 14.0) - 0.5) * 0.25) * ${rust.toFixed(3)};
          float scratch = smoothstep(0.86, 0.95, grN(vec2(gu.x * 22.0 + gu.y * 6.0, gu.y * 1.4)));
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.42, 0.33, 0.24), grDirt);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.07, 0.022) * (0.6 + grN(gu * 9.0)), grRust);
          diffuseColor.rgb *= 1.0 + scratch * ${(dirt * 0.5).toFixed(3)};
        }`,
      )
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + grDirt * 0.3 + grRust * 0.5, 0.0, 1.0);")
      .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor *= 1.0 - grRust * 0.8;");
  };
  mat.customProgramCacheKey = () => `grime-${dirt}-${rust}-${scale}-${key ? key() : ""}`;
  mat.needsUpdate = true;
  return mat;
}
