/**
 * Frozen, fading copies of a fighter's pose, left behind by a perfect dodge. A copy shares the
 * fighter's geometry and holds its own still skeleton, so it costs only the draw.
 */
import * as THREE from "three";

interface Ghost {
  group: THREE.Group;
  material: THREE.MeshLambertMaterial;
  life: number;
}

const LIFE = 0.55;
const OPACITY = 0.55;

export class Afterimage {
  private ghosts: Ghost[] = [];
  private next = 0;
  private left = 0;
  private wait = 0;
  private source: THREE.Object3D | null = null;

  constructor(private scene: THREE.Scene) {}

  /** Leaves `count` copies of `source`, one now and the rest a moment apart. */
  burst(source: THREE.Object3D, count = 5): void {
    this.source = source;
    this.left = count;
    this.wait = 0;
  }

  /** `dt` in real seconds, so the trail keeps its pace through slow motion. */
  update(dt: number): void {
    if (this.left > 0 && (this.wait -= dt) <= 0) {
      this.drop();
      this.left--;
      this.wait = 0.075;
    }
    for (const g of this.ghosts) {
      if (g.life <= 0) continue;
      g.life -= dt;
      g.material.opacity = OPACITY * Math.max(0, g.life / LIFE);
      g.group.visible = g.life > 0;
    }
  }

  clear(): void {
    this.left = 0;
    for (const g of this.ghosts) {
      g.life = 0;
      g.group.visible = false;
    }
  }

  private make(): Ghost {
    const material = new THREE.MeshLambertMaterial({
      color: 0x000000,
      emissive: 0x6fa8ff,
      emissiveIntensity: 1.6,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    // Bright at the silhouette, faint face on: a soft, smeared shape rather than a solid double.
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        "diffuseColor.a *= 0.08 + pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 2.0);\n#include <opaque_fragment>",
      );
    };
    const group = new THREE.Group();
    this.scene.add(group);
    return { group, material, life: 0 };
  }

  private drop(): void {
    const source = this.source;
    if (!source) return;
    if (this.ghosts.length < 6) this.ghosts.push(this.make());
    const ghost = this.ghosts[this.next++ % this.ghosts.length];
    ghost.group.clear();
    source.updateWorldMatrix(true, true);
    source.traverseVisible((o) => {
      const mesh = o as THREE.SkinnedMesh;
      if (!mesh.isMesh || (mesh as unknown as THREE.InstancedMesh).isInstancedMesh) return;
      let copy: THREE.Mesh;
      if (mesh.isSkinnedMesh) {
        const bones = mesh.skeleton.bones.map((b) => {
          const still = new THREE.Bone();
          still.matrixWorld.copy(b.matrixWorld);
          return still;
        });
        const skinned = new THREE.SkinnedMesh(mesh.geometry, ghost.material);
        skinned.bind(new THREE.Skeleton(bones, mesh.skeleton.boneInverses), mesh.bindMatrix);
        skinned.bindMatrixInverse.copy(mesh.bindMatrixInverse);
        skinned.bindMode = THREE.DetachedBindMode;
        copy = skinned;
      } else copy = new THREE.Mesh(mesh.geometry, ghost.material);
      copy.matrixAutoUpdate = false;
      copy.matrixWorldAutoUpdate = false;
      copy.matrixWorld.copy(mesh.matrixWorld);
      copy.frustumCulled = false;
      ghost.group.add(copy);
    });
    ghost.life = LIFE;
    ghost.material.opacity = OPACITY;
    ghost.group.visible = true;
  }
}
