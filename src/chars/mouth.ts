/** Small speech morph on the supplied face/lower mask. Helmet and eyes stay rigid. */
import * as THREE from "three";

export interface MouthSpec {
  /** Offset from the rest head joint in model-facing world metres; front depth is fitted to the face. */
  offset: [number, number, number];
  width: number;
  opening: number;
  masked?: boolean;
}

const smooth = (a: number, b: number, x: number) => {
  const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

export function addMouth(root: THREE.Object3D, head: THREE.Bone, spec: MouthSpec): (open: number) => void {
  const open = { value: 0 };
  const controls: { mesh: THREE.SkinnedMesh; index: number }[] = [];
  root.updateMatrixWorld(true);
  const worldQ = head.getWorldQuaternion(new THREE.Quaternion()).invert();
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(worldQ);
  const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(worldQ);
  const side = new THREE.Vector3(1, 0, 0).applyQuaternion(worldQ);
  const scale = head.getWorldScale(new THREE.Vector3()).x;
  const at = head.worldToLocal(head.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(...spec.offset)));

  root.traverse((object) => {
    const mesh = object as THREE.SkinnedMesh;
    if (!mesh.isSkinnedMesh) return;
    const bone = mesh.skeleton.bones.indexOf(head);
    if (bone < 0) return;
    const sourceGeo = mesh.geometry;
    const position = sourceGeo.getAttribute("position");
    const indices = sourceGeo.getAttribute("skinIndex"), weights = sourceGeo.getAttribute("skinWeight");
    if (!indices || !weights) return;
    const toHead = new THREE.Matrix4().multiplyMatrices(mesh.skeleton.boneInverses[bone], mesh.bindMatrix);
    const fromHead = new THREE.Matrix3().setFromMatrix4(toHead.clone().invert());
    const points = new Float32Array(position.count * 4);
    const frontSamples: number[] = [];
    const point = new THREE.Vector3();
    for (let i = 0; i < position.count; i++) {
      let weight = 0;
      for (let k = 0; k < 4; k++) if (indices.getComponent(i, k) === bone) weight += weights.getComponent(i, k);
      point.fromBufferAttribute(position, i).applyMatrix4(toHead).sub(at).multiplyScalar(scale);
      const x = point.dot(side), y = point.dot(up), z = point.dot(forward);
      points.set([x, y, z, weight], i * 4);
      if (weight > 0.4 && Math.abs(x) < spec.width && Math.abs(y) < 0.018) frontSamples.push(z);
    }
    if (frontSamples.length < 3) {
      console.warn(`[mouth] ${mesh.name}: no face surface at configured mouth`);
      return;
    }
    frontSamples.sort((a, b) => a - b);
    const faceDepth = frontSamples[Math.floor(frontSamples.length * 0.85)];
    const delta = new Float32Array(position.count * 3);
    const mouthAttribute = new Float32Array(position.count * 4);
    let moving = 0;
    for (let i = 0; i < position.count; i++) {
      const x = points[i * 4], y = points[i * 4 + 1], z = points[i * 4 + 2] - faceDepth;
      const headWeight = points[i * 4 + 3];
      const jaw = smooth(0.007, -0.016, y) * smooth(-0.085, -0.055, y)
        * smooth(spec.width * 1.8, spec.width * 0.9, Math.abs(x))
        * smooth(-0.065, -0.015, z) * smooth(0.045, 0.018, z) * headWeight;
      // A small jaw rotation around a point behind the lip; full opening is 3–12 mm.
      const angle = spec.opening / 0.075 * jaw;
      const py = y + 0.005, pz = z + 0.075;
      const dy = py * Math.cos(angle) - pz * Math.sin(angle) - py;
      const dz = py * Math.sin(angle) + pz * Math.cos(angle) - pz;
      point.copy(up).multiplyScalar(dy / scale).addScaledVector(forward, dz / scale).applyMatrix3(fromHead);
      delta.set(point.toArray(), i * 3);
      mouthAttribute.set([x / spec.width, y, z, headWeight], i * 4);
      if (jaw > 0.02) moving++;
    }
    if (!moving) return;
    mesh.geometry = sourceGeo.clone();
    const geo = mesh.geometry;
    const existing = geo.morphAttributes.position ?? [];
    if (existing.length && !geo.morphTargetsRelative) {
      for (let i = 0; i < position.count; i++) for (let k = 0; k < 3; k++) delta[i * 3 + k] += position.getComponent(i, k);
    } else if (!existing.length) geo.morphTargetsRelative = true;
    const morph = new THREE.Float32BufferAttribute(delta, 3);
    morph.name = "speechOpen";
    const oldInfluences = mesh.morphTargetInfluences?.slice() ?? [];
    geo.morphAttributes.position = [...existing, morph];
    mesh.updateMorphTargets();
    oldInfluences.forEach((value, i) => mesh.morphTargetInfluences![i] = value);
    controls.push({ mesh, index: existing.length });
    mesh.userData.speechMouth = { vertices: moving, masked: !!spec.masked, opening: spec.opening };

    // An exposed face gets a small dark oral opening. Masks retain their original texture.
    if (!spec.masked) {
      geo.setAttribute("aMouth", new THREE.Float32BufferAttribute(mouthAttribute, 4));
      const materials = [mesh.material].flat() as THREE.MeshStandardMaterial[];
      const changed = materials.map((source) => {
        const mat = source.clone();
        const previous = source.onBeforeCompile;
        const key = source.customProgramCacheKey.call(source);
        mat.onBeforeCompile = (shader, renderer) => {
          previous.call(mat, shader, renderer);
          shader.uniforms.uSpeechOpen = open;
          shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 aMouth;\nvarying vec4 vSpeechMouth;")
            .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSpeechMouth = aMouth;");
          shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec4 vSpeechMouth;\nuniform float uSpeechOpen;")
            .replace("#include <color_fragment>", `#include <color_fragment>
              float height = 0.0005 + 0.007 * uSpeechOpen;
              float oval = length(vec2(vSpeechMouth.x / 0.7, (vSpeechMouth.y + 0.003 * uSpeechOpen) / height));
              float mouth = (1.0 - smoothstep(0.7, 1.0, oval)) * step(-0.02, vSpeechMouth.z)
                * step(0.4, vSpeechMouth.w) * clamp(uSpeechOpen * 4.0, 0.0, 1.0);
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.018, 0.003, 0.003), mouth);`);
        };
        mat.customProgramCacheKey = () => `${key}-speech-mouth`;
        return mat;
      });
      mesh.material = Array.isArray(mesh.material) ? changed : changed[0];
    }
  });
  return (value) => {
    open.value = THREE.MathUtils.clamp(Number.isFinite(value) ? value : 0, 0, 1);
    for (const control of controls) control.mesh.morphTargetInfluences![control.index] = open.value;
  };
}
