# Boss fights

All three use the existing `Boss.ts` move set (`combo`, `comboDelay`, `overhead`, `thrust`, `leap`, `sweep`, `grab`, `flurry`) and `DIFFICULTY` tuning. A boss is **data**: a `BossProfile` of allowed moves, pick weights, tempo, gap, vitality and posture multipliers, phases, body variant, arena mood. Do not copy `Boss.ts` per boss. Numbers below are starting values, to be tuned by playtest; they are multipliers on the current Medium general.

## 1. Jinpachi, the Gatekeeper
- Body: general body, no helmet/menpo/cape, height x1.04, brown cloth tint.
- Arena: clear dusk, light snow, lanterns lit.
- 1 phase. Vitality x0.6, posture x0.7, tempo 0.88, gap x1.4.
- Moves: combo 0.45, overhead 0.35, thrust 0.12, idle 0.08. No leap, grab, sweep, flurry.
- Teaching: on the first overhead show a one-line prompt "Tap right mouse as it lands". First thrust shows the 危 explanation.
- Character in motion: long idles, a drink gesture after winning an exchange (punishable).

## 2. Kagemaru, the Masked Captain
- Body: general body with menpo, no horns, height x0.97, near-black tint.
- Arena: night, lanterns go out at fight start, blue moonlight, wind up.
- 1 phase with a 50% vitality change. Vitality x0.75, posture x0.85, tempo 1.08, gap x0.75.
- Moves: flurry 0.22, comboDelay 0.22, thrust 0.24, sweep 0.18, combo 0.14.
- Below 50%: adds vanish-and-strike (reuse the Crow Step effect from `Abilities.ts`/`Fx.ts`, with a 0.5 s sound cue before reappearing, always from the camera side so it can be seen).

## 3. Onikage Masatora
- Body and move set: the current general, unchanged.
- Arena: blizzard, moon behind him; phase 2 red rim light (existing).
- 2 phases as now, with C06 between. After the second deathblow, C07 instead of the automatic finisher; END plays the existing finisher.

## Done when
Each boss can be beaten and can beat the player; retry restarts that fight (not the chapter) and skips seen cutscenes; `node tools/fairness.mjs` passes for each profile.
