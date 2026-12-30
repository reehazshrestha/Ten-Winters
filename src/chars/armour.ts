/**
 * Armour the general's body does not come with, laced from small plates: a skirt of tassets,
 * shin guards, and for the man who wears no helmet a straw hat and a sake gourd. Each part is
 * built around its bone in the body's own frame (y up, z forward), in metres.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const lacquer = () => new THREE.MeshStandardMaterial({ color: 0x231a1c, roughness: 0.42, metalness: 0.55 });
const cord = () => new THREE.MeshStandardMaterial({ color: 0x7a1d14, roughness: 0.85 });
const brass = () => new THREE.MeshStandardMaterial({ color: 0x8a6a2c, roughness: 0.38, metalness: 0.85 });

/** One hanging panel: overlapping lames, each with its row of lacing, ending in a metal edge. */
function panel(width: number, rows: number, drop: number): THREE.Group {
  const lames: THREE.BufferGeometry[] = [];
  const laces: THREE.BufferGeometry[] = [];
  const h = drop / rows;
  for (let r = 0; r < rows; r++) {
    const w = width * (1 + r * 0.07);
    const y = -h * (r + 0.5);
    lames.push(new THREE.BoxGeometry(w, h * 1.12, 0.014).rotateX(-0.09).translate(0, y, r * 0.004));
    for (let k = -2; k <= 2; k++) laces.push(new THREE.BoxGeometry(0.009, h * 0.5, 0.006).translate((k * w) / 5.4, y + h * 0.22, r * 0.004 + 0.011));
  }
  const g = new THREE.Group();
  g.add(new THREE.Mesh(mergeGeometries(lames), lacquer()), new THREE.Mesh(mergeGeometries(laces), cord()));
  const hem = new THREE.Mesh(new THREE.BoxGeometry(width * (1 + rows * 0.07), 0.016, 0.022), brass());
  hem.position.set(0, -drop, rows * 0.004);
  g.add(hem);
  return g;
}

/** Tassets hung all round the belt. */
function kusazuri(): THREE.Group {
  const g = new THREE.Group();
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + Math.PI / 7;
    const p = panel(0.13, 4, 0.34);
    p.position.set(Math.sin(a) * 0.19, 0.02, Math.cos(a) * 0.16);
    p.rotation.set(0, a, 0);
    p.rotateX(-0.2);
    g.add(p);
  }
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.07, 24, 1, true), cord());
  belt.scale.z = 0.85;
  belt.position.y = 0.04;
  belt.material.side = THREE.DoubleSide;
  g.add(belt);
  return g;
}

/** Splinted guard down the front of the shin. */
function suneate(): THREE.Group {
  const g = new THREE.Group();
  const splint = new THREE.BoxGeometry(0.026, 0.3, 0.012);
  for (let k = -2; k <= 2; k++) {
    const m = new THREE.Mesh(splint, lacquer());
    const a = k * 0.42;
    m.position.set(Math.sin(a) * 0.075, -0.22, Math.cos(a) * 0.075);
    m.rotation.y = a;
    g.add(m);
  }
  for (const y of [-0.09, -0.34]) {
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.008, 6, 20), cord());
    tie.rotation.x = Math.PI / 2;
    tie.position.y = y;
    g.add(tie);
  }
  const knee = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), brass());
  knee.rotation.x = Math.PI / 2;
  knee.position.set(0, -0.02, 0.06);
  g.add(knee);
  return g;
}

/** A travelling straw hat. */
function kasa(): THREE.Group {
  const straw = new THREE.MeshStandardMaterial({ color: 0x9a7b45, roughness: 0.95, side: THREE.DoubleSide, flatShading: true });
  const g = new THREE.Group();
  g.name = "hat";
  const crown = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.17, 28, 1, true), straw);
  crown.position.y = 0.21;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.009, 6, 32), cord());
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.125;
  g.add(crown, rim);
  return g;
}

/** The drinker's gourd, hung at the hip. */
function gourd(): THREE.Group {
  const skin = new THREE.MeshStandardMaterial({ color: 0x8b5a24, roughness: 0.55 });
  const g = new THREE.Group();
  g.name = "hat";
  for (const [r, y] of [[0.075, -0.2], [0.048, -0.105]]) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), skin);
    b.position.set(0.26, y, -0.02);
    g.add(b);
  }
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.14, 6), cord());
  neck.position.set(0.25, -0.02, -0.02);
  g.add(neck);
  return g;
}

const PARTS: Record<string, () => THREE.Group> = { kusazuri, suneate, kasa, gourd };

export function armourPart(name: string): THREE.Group | null {
  const part = PARTS[name]?.();
  part?.traverse((o) => {
    o.castShadow = o.receiveShadow = true;
  });
  return part ?? null;
}
