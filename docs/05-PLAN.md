# Implementation plan

Game name: **Ten Winters 十冬**. Done already in basic form: mode menu, text cutscenes, chapter save and the three boss profiles (`src/story/`), so steps 2 to 4 now mean: camera direction and actor clips, the C06 mid-fight scene, the spare/end choice with C08, per-boss body and arena mood, the 50% vanish move. `src/story/dialogue.json` is the copy the game reads; keep `docs/dialogue.json` the same.

Do the steps in order. After each: `pnpm build`, then run the listed check, then note what was done and what was not run in `docs/PROGRESS.md`.

| # | Task | Check |
|---|---|---|
| 1 | Initial commit of the current state on a new branch | `git log` |
| 2 | Cutscene player: data-driven shots (camera from/to, actor clip, lines, duration), skip, subtitles, pause-safe. New `src/story/` | C01 plays with subtitles and no audio |
| 3 | Story state machine and save: scene and boss order from `01-STORY.md` | Reload resumes at the last beaten boss |
| 4 | `BossProfile` data and the three bosses from `02-BOSSES.md` | `node tools/fairness.mjs` |
| 5 | Voice generation and voice bus | All ids in `dialogue.json` have a file |
| 6 | SFX layering and music changes | `node tools/audio-render.mjs` |
| 7 | Male player leftovers (below) | `?debug=anim`, `node tools/mech.mjs` |
| 9 | Touch controls (below) | Real phone |
| 8 | Rename title, UI text "kunoichi/her" to Ren/him, README credits | Search the source for leftovers |

## Male player character (done)
The hero is now Grab3D's "Samurai" (CC0, AI-assisted: see `assets_src/samurai-grab3d-LICENSE.txt`), simplified to 45k triangles and driven by the existing 41 clips through `node tools/retarget_hero.mjs assets_src/samurai-grab3d-rigged.glb public/assets/chars/player.glb`. Mechanics (`tools/mech.mjs`) and combat (`tools/combat.mjs`) checks passed. Still to do: male voice vowels in `audio/voice.ts`, text that says "her/kunoichi", README, a look through every move in `?debug=anim` for armour clipping.

## Settings menu (done)
`src/ui/settings.ts` (home menu, or O anywhere). Add new options there, and keep presets honest: measure before changing them.

## Touch devices (not started)
The game needs keyboard and mouse, so phones and tablets cannot play it. Needed: on-screen stick, attack, guard (tap timing matters), dodge, jump, heal, lock-on, feeding `core/Input.ts`, then test on real devices.

## Performance
Done (measured on the owner's Intel Iris Xe, headless Chrome, 1920x1080):
- MSAA replaced by SMAA; shadow map 4096 to 2048; lighter AO, god rays, bloom; idle post passes skipped; back faces of solid architecture culled.
- Automatic render resolution, 0.65 to 1.25 of window size. `?res=1` locks it.
- Full-resolution frame time went from about 134 ms to 92 ms. In-fight rate went from about 7 fps to about 17 fps with automatic resolution (1248x702). **Still not smooth.**

Next, in expected order of gain (measure each, keep only if the picture holds):
1. Static shadow map for the arena, separate small one for the two fighters.
2. Bake the seven lantern lights into the floor/roof; keep real lights only for sparks.
3. Depth pre-pass or merged arena materials to cut overdraw; remove roof tiles hidden under snow (250k triangles in `Roof_clay`).
Do not claim 60 fps without measuring it on this laptop.

## Rules
- Keep `LICENSE` and the upstream author notice. Code is MIT; assets have their own terms. Mixamo files fall under Adobe's terms: re-download with the owner's account before publishing.
- The upstream `LICENSE` lists assets that do not match this repo. Check what is really in `public/` before publishing.
- No paid services, no API keys in the client.
- Do not break deflect, posture, deathblow, difficulty or controls.

## Soundtrack and cutscene voice (handoff)
The owner wants Ludwig Göransson's "Sirens" (The Odyssey soundtrack, Universal, all rights reserved). It is not downloaded or included: publishing it needs a licence. The game plays whatever the owner puts in `public/assets/music/` (see its README; git-ignored), with separate fight and cutscene sections. Cutscene voice lines are DeepSeek's task: play them from `src/story/story.ts` `show()` and duck the music with `game.audio.setDuck` while a line plays.

## Animation notes
`tools/retarget_hero.mjs` builds the hero's GLB. Stance, walk, back and side steps, turns, guard, block impact and the three cuts are retargeted from the enemy's clips (`boss.glb`); `finisher` and `deathblow` are hand-keyed in the script; the rest come from `assets_src/kunoichi-player.glb`. Re-run the script after editing.
- `armsOnly` (`skinnedConfig.ts`): blade steering moves the arms only.
- `twist` (`skinnedConfig.ts`): per-cut hip turn, front-foot step and crouch, applied at runtime by `applyTwist` in `SkinnedCharacter.ts`.
- `relaxWrists` caps wrist bend in the script; `MAX_WRIST` caps it for in-game blade steering.
- The enemy's deflected reaction is the `stumble` clip; arm IK is released over 0.22 s (`releaseArms`).

## Movement, camera, world (done)
- Mouse drives the camera; Q or middle click locks on. Without lock-on the hero faces the camera and side/back steps; only a run turns to its heading (`Player.ts`).
- Time of day and weather presets: `src/world/Atmosphere.ts`, chosen in Settings > World. Wear shader: `src/world/grime.ts`. Rain has no wet ground or sound yet.
- Gameplay ground is y = 0; roof and snow relief is pressed down in the play area (`Arena.ts`, `SnowField.ts`). Keep new floor geometry at or below it.
- Checks: `npm run build`, then `node tools/combat.mjs` and `node tools/mech.mjs` against `npm run preview` (see `tools/gpu.mjs` for the browser flags).
