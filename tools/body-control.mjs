// Real-asset regression checks for post-mixer pose restoration and constrained reaches.
// Run against the dev server: node tools/body-control.mjs
import { launch } from './gpu.mjs';
const { browser, page, errors } = await launch({ width: 640, height: 360 });
try {
  const results = await page.evaluate(async () => {
    const { game: g, dev } = window.__duel;
    g.pause();
    const T = await dev.three();
    const f = g.playerBody.active;
    if (f.kind !== 'skinned') throw new Error('Requires the real skinned hero');
    const wind = new T.Vector3();
    const out = [];
    for (const clip of ['curse', 'attack1', 'attack2', 'attack3', 'deathblow', 'finisher', 'curseSurge', 'curseSurgeFast']) {
      f.setSheathed(false, true);
      f.resetCloth();
      g.playerBody.play(clip, 0);
      for (let i = 0; i < 90; i++) g.playerBody.step(1 / 120, wind, i / 120);
      // Every post-mixer correction, including multiple edits to one bone, must unwind to
      // the earliest saved pose. This catches the original forward-order restoration bug.
      const baseline = new Map();
      for (const saved of f.untwisted) if (!baseline.has(saved.bone)) baseline.set(saved.bone, saved.q.clone());
      f.undoTwist();
      const drift = Math.max(0, ...[...baseline].map(([bone, q]) => Math.max(...q.toArray().map((v, i) => Math.abs(v - bone.quaternion.toArray()[i])))));
      out.push({ name: `${clip}: restore sampled pose`, ok: drift < 1e-6, drift });
      f.step(0, wind, 0);
      const before = [...f.bones.values()].map(b => b.quaternion.clone());
      for (let i = 0; i < 10; i++) { f.beginRender(wind); f.endRender(); }
      const renderDrift = Math.max(...[...f.bones.values()].map((b, i) => Math.max(...b.quaternion.toArray().map((v, j) => Math.abs(v - before[i].toArray()[j])))));
      out.push({ name: `${clip}: render is reversible`, ok: renderDrift < 1e-6, drift: renderDrift });
    }
    f.setSheathed(true, true);
    f.rig.vel.set(0, 0, 4.7);
    g.playerBody.play('run', 0);
    let minBend = Math.PI, finite = true;
    for (let i = 0; i < 120; i++) {
      g.playerBody.step(1 / 120, wind, i / 120);
      for (const side of ['Left', 'Right']) {
        const a = f.bones.get(`${side}Arm`).getWorldPosition(new T.Vector3());
        const b = f.bones.get(`${side}ForeArm`).getWorldPosition(new T.Vector3());
        const c = f.bones.get(`${side}Hand`).getWorldPosition(new T.Vector3());
        minBend = Math.min(minBend, Math.PI - a.sub(b).angleTo(c.sub(b)));
      }
      finite &&= [...f.bones.values()].every(b => b.quaternion.toArray().every(Number.isFinite));
    }
    out.push({ name: 'sheathed run: finite poses and elbows remain bent', ok: finite && minBend > 0.2, minBend });
    // Exercise the path the old tests skipped: cinematics enabled, no scripted bots.
    for (const repeat of [false, true]) {
      g.startFight(); g.cinematics = true;
      g.bot.play = g.bot.deflect = false;
      g.boss.passive = true; g.place(repeat ? 1.2 : 6);
      if (repeat) g.stats.abilities.curse = 1;
      g.input.press('ability1'); g.input.release('ability1');
      const clips = new Set();
      let planted = null, drift = 0, sawSurge = false, cameraGap = Infinity;
      const duration = repeat ? 1.1 : 2.2;
      for (let i = 0; i < Math.ceil((duration + 0.3) * 120); i++) {
        g.fixed(1 / 120);
        if (i % 2 === 1) g.frame(1 / 60, false);
        clips.add(f.clipName);
        if (g.surgeT >= 0) {
          sawSurge = true;
          if (g.surgeT > 0.15) {
            const ray = new T.Line3(g.cam.pos, f.rig.chestW);
            const nearest = ray.closestPointToPoint(g.bossBody.rig.chestW, true, new T.Vector3());
            cameraGap = Math.min(cameraGap, nearest.distanceTo(g.bossBody.rig.chestW));
          }
          const feet = ['LeftFoot', 'RightFoot'].map(n => f.bones.get(n).getWorldPosition(new T.Vector3()));
          if (g.surgeT > 0.25 && g.surgeT < duration - 0.25) {
            if (!planted) planted = feet;
            else drift = Math.max(drift, ...feet.map((p, k) => p.distanceTo(planted[k])));
          }
        }
      }
      const expected = repeat ? 'curseSurgeFast' : 'curseSurge';
      out.push({ name: `${expected}: actual cinematic uses the dedicated clip and returns control`, ok: sawSurge && clips.has(expected) && !clips.has('reviveBurst') && g.surgeT < 0 && g.player.state === 'move' && g.player.abil.used.curse === 1, clips: [...clips] });
      out.push({ name: `${expected}: planted feet during the presentation`, ok: drift < 0.025, drift });
      out.push({ name: `${expected}: boss stays clear of the casting camera`, ok: cameraGap > 0.4, cameraGap });
    }
    const { CALM_SPEED } = await import("/src/chars/scabbard.ts");
    // Explicit running must match translation speed instead of bypassing locomotion rates.
    f.setSheathed(true, true); f.rig.vel.set(0, 0, 6); f.play('run', 0); f.step(1 / 120, wind, 0);
    out.push({ name: 'explicit sheathed run matches measured stride speed', ok: Math.abs(f.cur.getEffectiveTimeScale() - 6 / CALM_SPEED.runSpeed) < 1e-5, rate: f.cur.getEffectiveTimeScale() });
    const runClip = f.clips.get('calm_run');
    let startHip, endHip, maxSway = 0;
    for (let i = 0; i <= 30; i++) {
      f.scrub('calm_run', runClip.duration * i / 30);
      const hip = f.bones.get('Hips').getWorldPosition(new T.Vector3());
      startHip ??= hip.clone(); endHip = hip;
      maxSway = Math.max(maxSway, Math.hypot(hip.x - startHip.x, hip.z - startHip.z));
    }
    const loopDrift = Math.hypot(endHip.x-startHip.x, endHip.z-startHip.z);
    out.push({ name: 'sheathed run keeps bounded pelvis weight transfer without root drift', ok: maxSway > 0.005 && maxSway < 0.046 && loopDrift < 1e-5, maxSway, loopDrift });
    return out;
  });
  for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.name} ${JSON.stringify(r)}`);
  if (results.some(r => !r.ok) || errors.length) process.exitCode = 1;
  if (errors.length) console.error(errors.join('\n'));
} finally { await browser.close(); }
