/** Low mist drifting over the ground: a few dozen soft, slow sheets that thin out near the eye. */
import * as THREE from "three";
import { rng } from "../core/math";
import { canvasTexture } from "./materials";

const COUNT = 46;
const SPAN = 34;

export class Mist {
  readonly group = new THREE.Group();
  private readonly puffs: { sprite: THREE.Sprite; drift: number; phase: number; base: number }[] = [];

  constructor() {
    const R = rng(77);
    const map = canvasTexture(128, 128, (g, w, h) => {
      for (let i = 0; i < 26; i++) {
        const x = w * (0.28 + R() * 0.44);
        const y = h * (0.34 + R() * 0.32);
        const r = w * (0.1 + R() * 0.17);
        const soft = g.createRadialGradient(x, y, 0, x, y, r);
        soft.addColorStop(0, "rgba(255,255,255,0.16)");
        soft.addColorStop(1, "rgba(255,255,255,0)");
        g.fillStyle = soft;
        g.fillRect(0, 0, w, h);
      }
    });
    for (let i = 0; i < COUNT; i++) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: 0xaebbd4, transparent: true, depthWrite: false, opacity: 0 }));
      const size = 5 + R() * 6;
      sprite.scale.set(size, size * 0.34, 1);
      sprite.position.set((R() * 2 - 1) * SPAN, 0.3 + R() * 0.55, (R() * 2 - 1) * SPAN);
      this.group.add(sprite);
      this.puffs.push({ sprite, drift: 0.12 + R() * 0.3, phase: R() * 6.283, base: 0.16 + R() * 0.16 });
    }
  }

  update(dt: number, wind: number, time: number, eye: THREE.Vector3): void {
    for (const p of this.puffs) {
      const q = p.sprite.position;
      q.x += p.drift * (0.4 + wind) * dt;
      if (q.x > SPAN) q.x -= SPAN * 2;
      // Never a white wall in front of the camera, and no hard edge where the field ends.
      const near = THREE.MathUtils.smoothstep(Math.hypot(q.x - eye.x, q.z - eye.z), 4, 11);
      const edge = 1 - THREE.MathUtils.smoothstep(Math.abs(q.x), SPAN - 8, SPAN);
      p.sprite.material.opacity = p.base * near * edge * (0.8 + 0.2 * Math.sin(time * 0.3 + p.phase));
    }
  }
}
