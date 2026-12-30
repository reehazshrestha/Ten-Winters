/**
 * The pines behind the story's places: a barked trunk hung with flat boughs, each a painted spray
 * of needles with snow lying on it, cut out by alpha. A few hundred triangles a tree.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { rng } from "../core/math";
import { canvasTexture } from "./materials";

/** A bough seen from above: the stem runs from the left edge to the right. */
function boughTexture(): THREE.CanvasTexture {
  const R = rng(91);
  return canvasTexture(512, 256, (g, w, h) => {
    const stroke = (x: number, y: number, a: number, len: number, width: number, colour: string) => {
      g.strokeStyle = colour;
      g.lineWidth = width;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
      g.stroke();
    };
    const needles = (x: number, y: number, a: number, len: number) => {
      for (let t = 0; t < len; t += 2.4) {
        const px = x + Math.cos(a) * t;
        const py = y + Math.sin(a) * t;
        for (const side of [-1, 1]) {
          const l = 15 + R() * 13;
          stroke(px, py, a + side * (0.65 + R() * 0.45), l * (1 - (0.45 * t) / len), 3, `hsl(${138 + R() * 24} ${24 + R() * 18}% ${11 + R() * 15}%)`);
        }
      }
      stroke(x, y, a, len, 4, "#2a1d14");
    };
    for (let i = 0; i < 15; i++) {
      const t = i / 15;
      const x = 14 + t * (w - 90);
      const reach = (1 - t * 0.75) * h * 0.46;
      for (const side of [-1, 1]) needles(x, h / 2, side * (0.55 + R() * 0.3), reach * (0.8 + R() * 0.4));
    }
    needles(10, h / 2, 0, w - 40);
    // Snow caught along the middle.
    for (let i = 0; i < 520; i++) {
      const x = 30 + R() * (w - 110);
      const spread = (1 - x / w) * h * 0.24;
      g.fillStyle = `rgba(${215 + R() * 30}, ${225 + R() * 25}, 250, ${0.35 + R() * 0.5})`;
      g.beginPath();
      g.ellipse(x, h / 2 + (R() - 0.5) * spread * 2, 2 + R() * 7, 1.5 + R() * 3.5, R() * 3.14, 0, 6.29);
      g.fill();
    }
  });
}

function barkTexture(): THREE.CanvasTexture {
  const R = rng(17);
  return canvasTexture(128, 256, (g, w, h) => {
    g.fillStyle = "#35261b";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 700; i++) {
      g.fillStyle = `hsl(${20 + R() * 14} ${18 + R() * 20}% ${8 + R() * 24}%)`;
      g.fillRect(R() * w, R() * h, 2 + R() * 6, 8 + R() * 34);
    }
  });
}

/** One pine, 6.4 m tall, as [geometry, material] pairs to be instanced. */
export function pine(): [THREE.BufferGeometry, THREE.Material][] {
  const R = rng(3);
  const trunk = new THREE.CylinderGeometry(0.06, 0.24, 6.2, 9, 1, true).translate(0, 3.1, 0);
  const boughs: THREE.BufferGeometry[] = [];
  const tiers = 13;
  for (let t = 0; t < tiers; t++) {
    const k = t / (tiers - 1);
    const y = 1.5 + k * 4.55;
    const reach = (2.1 - 1.6 * k) * (0.85 + R() * 0.3);
    const count = 8 - Math.floor(k * 3);
    for (let i = 0; i < count; i++) {
      // Four segments along the bough so it can sag under its snow.
      const card = new THREE.PlaneGeometry(reach, reach * 0.82, 4, 2).rotateX(-Math.PI / 2).translate(reach / 2, 0, 0);
      const p = card.getAttribute("position");
      for (let v = 0; v < p.count; v++) {
        const along = p.getX(v) / reach;
        p.setY(v, -along * along * reach * 0.34 - Math.abs(p.getZ(v)) * 0.22);
      }
      card.rotateZ(0.06 - R() * 0.12).rotateY((i / count) * Math.PI * 2 + t * 0.9 + R() * 0.3).translate(0, y + R() * 0.2, 0);
      card.computeVertexNormals();
      boughs.push(card);
    }
  }
  // The leader: two crossed cards standing at the top.
  for (const a of [0, Math.PI / 2]) boughs.push(new THREE.PlaneGeometry(1.0, 0.55).rotateZ(Math.PI / 2).rotateY(a).translate(0, 6.3, 0));
  const needles = new THREE.MeshStandardMaterial({ map: boughTexture(), alphaTest: 0.25, side: THREE.DoubleSide, roughness: 0.9 });
  const bark = new THREE.MeshStandardMaterial({ map: barkTexture(), roughness: 0.95 });
  return [[trunk, bark], [mergeGeometries(boughs), needles]];
}
