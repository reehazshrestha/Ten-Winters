/**
 * A talking mouth for models with no jaw bone or face shapes: the head's vertices below the mouth
 * line drop a little and a dark opening is painted between the lips, both driven by one value.
 */
import * as THREE from "three";

/** Mouth position and head axes in the head bone's own units (centimetres on these rigs). */
export interface MouthSpec {
  at: [number, number, number];
  up: [number, number, number];
  forward: [number, number, number];
}

export function addMouth(root: THREE.Object3D, head: THREE.Bone, spec: MouthSpec): (open: number) => void {
  const open = { value: 0 };
  const up = new THREE.Vector3(...spec.up).normalize();
  const fwd = new THREE.Vector3(...spec.forward).normalize();
  const side = new THREE.Vector3().crossVectors(up, fwd).normalize();
  const at = new THREE.Vector3(...spec.at);

  root.traverse((o) => {
    const mesh = o as THREE.SkinnedMesh;
    if (!mesh.isSkinnedMesh) return;
    const bone = mesh.skeleton.bones.indexOf(head);
    if (bone < 0) return;
    const geo = mesh.geometry;
    const pos = geo.getAttribute("position");
    const index = geo.getAttribute("skinIndex");
    const weight = geo.getAttribute("skinWeight");
    // Rest pose: mesh space to head space.
    const toHead = new THREE.Matrix4().multiplyMatrices(mesh.skeleton.boneInverses[bone], mesh.bindMatrix);
    const data = new Float32Array(pos.count * 4);
    const v = new THREE.Vector3();
    let any = false;
    for (let i = 0; i < pos.count; i++) {
      let w = 0;
      for (let k = 0; k < 4; k++) if (index.getComponent(i, k) === bone) w += weight.getComponent(i, k);
      v.fromBufferAttribute(pos, i).applyMatrix4(toHead).sub(at);
      data.set([v.dot(side), v.dot(up), v.dot(fwd), w], i * 4);
      if (w > 0.5 && v.lengthSq() < 16) any = true;
    }
    if (!any) return;
    geo.setAttribute("aMouth", new THREE.BufferAttribute(data, 4));
    // One head-space unit straight down, expressed in mesh space.
    const down = up.clone().negate().applyMatrix3(new THREE.Matrix3().setFromMatrix4(toHead.clone().invert()));

    const source = mesh.material as THREE.MeshStandardMaterial;
    const mat = source.clone();
    mat.onBeforeCompile = source.onBeforeCompile;
    const prev = mat.onBeforeCompile;
    const key = source.customProgramCacheKey.call(source);
    mat.onBeforeCompile = (sh, r) => {
      prev.call(mat, sh, r);
      sh.uniforms.uOpen = open;
      sh.uniforms.uJawDown = { value: down };
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nattribute vec4 aMouth;\nvarying vec4 vMouth;\nuniform float uOpen;\nuniform vec3 uJawDown;")
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          vMouth = aMouth;
          float jaw = smoothstep(0.1, -0.8, aMouth.y) * smoothstep(-7.0, -4.0, aMouth.y)
            * smoothstep(3.8, 2.0, abs(aMouth.x)) * smoothstep(-5.0, -2.0, aMouth.z) * step(0.5, aMouth.w);
          transformed += uJawDown * jaw * uOpen * 0.85;`,
        );
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec4 vMouth;\nuniform float uOpen;").replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float gape = length(vec2(vMouth.x / 1.8, (vMouth.y + 0.3 * uOpen) / (0.1 + 0.52 * uOpen)));
        float lips = (1.0 - smoothstep(0.65, 1.0, gape)) * step(-2.0, vMouth.z) * step(0.5, vMouth.w) * clamp(uOpen * 3.0, 0.0, 1.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.025, 0.004, 0.004), lips);`,
      );
    };
    mat.customProgramCacheKey = () => `${key}-mouth`;
    mesh.material = mat;
  });
  return (v) => {
    open.value = v;
  };
}
