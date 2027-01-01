/** Share the supplied sword pair's identical maps across actor instances, at native resolution. */
import * as THREE from "three";
const cache = new Map<string, THREE.Texture>();
const slots = ["map", "normalMap", "roughnessMap", "metalnessMap", "aoMap", "emissiveMap"] as const;
export function shareSwordTextures(root: THREE.Object3D): void {
  const discarded = new Set<ImageBitmap>();
  const retained = new Set<unknown>();
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
    for (const material of [mesh.material].flat() as THREE.MeshStandardMaterial[]) {
      for (const slot of slots) {
        const texture = material[slot];
        if (!texture?.name) continue;
        const image = texture.image as { width?: number; height?: number } | undefined;
        const key = [texture.name, image?.width, image?.height, texture.colorSpace, texture.channel,
          texture.wrapS, texture.wrapT, texture.flipY, ...texture.repeat.toArray(), ...texture.offset.toArray()].join("|");
        const shared = cache.get(key);
        if (shared && shared !== texture) {
          material[slot] = shared;
          if (typeof ImageBitmap !== "undefined" && image instanceof ImageBitmap) discarded.add(image);
          texture.dispose();
        } else cache.set(key, texture);
        retained.add(material[slot]?.image);
        material[slot]!.anisotropy = 16;
      }
    }
  });
  // A bitmap may be used by several PBR slots; only release it after all replacements are known.
  for (const bitmap of discarded) if (!retained.has(bitmap)) bitmap.close();
}
