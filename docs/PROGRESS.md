# Progress

One entry per plan step in `docs/05-PLAN.md`. Agent name is the model that did the work.

## Step 1: Initial commit of the current state on a new branch
- **Agent:** DeepSeek 4.1 Flash 12-14
- **Done:** Created local branch `story-continue` from `main` (`44e3d8a`). No push.
- **Tooling fix (uncommitted at the time, included in step 2 commit):** `tools/gpu.mjs` now uses ANGLE/OpenGL on Linux (`--use-angle=gl`, `--disable-gpu-sandbox`) instead of D3D11, so headless Chromium uses the real Intel Iris Xe GPU instead of SwiftShader. Playwright Chromium was installed for the test tools.
- **Checked:** `git branch`, baseline `npm run build`, `tools/combat.mjs` (ALL PASS 19), `tools/mech.mjs` (ALL PASS).
- **Not run:** nothing skipped for this step.

## Step 2: Cutscene player
- **Agent:** DeepSeek 4.1 Flash 12-14
- **Done:**
  - `src/story/shots.ts`: data-driven shot list for C00–C08B (camera from/to + look from/to + fov, actor rooftop pose/yaw/clip, hide flags, black screen, title card, dialogue ids, fixed/min duration, hold).
  - `src/story/cutscene.ts`: `CutscenePlayer` plays shots over the live rooftop, letterboxed, with subtitles from `dialogue.json`, shot end = last line + 0.4 s (voice duration when a recording exists, otherwise a reading-time estimate), skip by holding Space/Enter 0.6 s with a progress line, and timing driven from the game's fixed step so pausing stops it.
  - `src/game/CameraRig.ts`: new `"shot"` camera mode (hard cut to `from`, eased push/tilt to `to` over the shot, fov interpolation, bypasses the arena clamp).
  - `src/game/Game.ts`: cutscene staging (`beginCutscene`, `endCutscene`, `stageCutsceneShot`) freezes combat updates in the title state and advances `onCutsceneTick`; `frame()`/`step()` still render/step actor cloth and animation.
  - `src/audio/Audio.ts`: `sayLine(id, onLen)` loads `public/audio/voice/<id>.ogg` if present, plays it on the existing voice bus and ducks music/ambience ~8 dB; `stopLine()` stops on skip/scene end. Missing recordings fall back silently to subtitle reading time (no console errors).
  - `src/story/story.ts`: uses `CutscenePlayer`; removed the old text-only scene DOM/CSS; global capture now tracks held Space/Enter for skip.
- **Checked:**
  - `npm run build` passed.
  - Browser check against `npm run preview` (port 5410, headless Chromium on real GPU): Story Mode opens C00+C01; black first shot; C01 shows all five lines in order (JINPACHI/REN…), camera shot mode active and moving, pause freezes subtitle for 0.7 s real time, holding Enter 0.85 s skips into fight 1 (`state: fight`, `cutsceneOn: false`), zero console/page errors; no voice recordings present yet (silent, no audio errors).
  - `tools/combat.mjs`: `ALL PASS (19)`.
  - `tools/mech.mjs`: `ALL PASS`.
- **Not run:** real phone/touch (not part of this step); full playthrough of every scene C00–C08B was not watched end-to-end (C01 checked in browser; all scene data typechecks).

## Step 3: Story state machine and save
- **Agent:** DeepSeek 4.1 Flash 12-14
- **Done:**
  - `src/story/story.ts`: versioned save in `localStorage` (`ten-winters.story`, `{ version: 1, chapter, seen }`) with defensive validation and one-time migration from the old `ten-winters.chapter` key. Scene/boss order from `docs/01-STORY.md`: C00 C01 → Jinpachi → C02 → C03 → Kagemaru → C04 → C05 → Masatora; progress saves at chapter start, when each boss is beaten (next chapter), and when a scene is marked seen; save clears at either ending. Seen scenes are filtered out on replay/chapter restart; retry after defeat restarts the fight directly. Continue shows the saved chapter even for chapter 1.
  - `src/game/Game.ts`: story hooks `onDeathblowEnd` (C06 between Masatora's phases) and `onFinalBlow` (second deathblow opens C07 instead of the automatic finisher); `beginCutscene(reset = false)` for mid-fight scenes (keeps combat vitals, hides HUD, frees cursor); `resumeSecondPhase()` restores phase-2 fight (one marker, full health via `rise()`, camera/HUD/taiko/pointer lock); cutscene-on now bypasses the state switch so soft scenes work over a live fight.
  - `src/story/cutscene.ts`: `PlayOptions` (`soft`, `choice`) and an on-frame choice overlay for C07 with SPARE / END buttons, mouse click and arrow/WASD + Enter/Space; skip is ignored while choosing. Optional choice also works with no shots (scene already seen).
  - Final fight: C06 plays in-engine after the first deathblow (soft scene, player health/gourds preserved) then Masatora rises into phase 2; C07 plays after the second deathblow, SPARE plays C08A then returns to the menu, END plays the existing finisher then C08B on the victory prompt, and both endings clear the save.
- **Checked:**
  - `npm run build` passed.
  - Browser checks against `npm run preview` (port 5410, headless Chromium, real GPU): fresh Story Mode saves `{version:1,chapter:0,seen:[C00,C01]}`; beating Jinpachi saves chapter 1 and plays C02, then C03 → Kagemaru; reload shows "Continue / Chapter 2 of 3" and resumes the Kagemaru fight without replaying C03; legacy `ten-winters.chapter = "2"` migrates to the v1 save and plays C05; C06 opens as a soft scene after the first deathblow with HUD hidden and pointer lock free, keeps player health 37 / gourd 1, then resumes fight phase 2 with full boss health and 1 marker; a seen C06 is skipped on retry and phase 2 starts immediately; second deathblow opens C07 with Spare/End buttons; SPARE plays C08A and clears the save back to the menu; END via ArrowRight+Enter plays the finisher, reaches victory, plays C08B and clears the save; zero console/page errors.
  - `tools/combat.mjs`: `ALL PASS (19)`.
  - `tools/mech.mjs`: `ALL PASS`.
- **Not run:** real phone/touch (not part of this step); a full human playthrough of all three bosses from start to finish (phases and endings verified through scripted browser checks); boss-specific data/arena/body changes and Kagemaru's 50% move are Step 4, not yet done.

## Step 4: Bosses
- **Agent:** DeepSeek 4.1 Flash 12-14
- **Done:**
  - `src/story/profiles.ts`: `BossProfile` data for Jinpachi, Kagemaru and Masatora from `docs/02-BOSSES.md` — kanji/latin names, lives/markers, vitality, posture, tempo, gap, move picks, allowed moves, drink, teach, long idle, vanish (Kagemaru), mood, body variant and arena/lantern mood hooks. Starting vitality/posture were tuned up for the one-life bosses because the doc starter values could be beaten by the input-mashing bot: Jinpachi `vitality 2.6, posture 1.5, tempo 0.95, gap 0.8` (from `0.6/0.7/0.88/1.4`); Kagemaru `vitality 1.7, posture 1.3` (from `0.75/0.85`, tempo 1.08 and gap 0.75 unchanged); Masatora unchanged.
  - `src/game/Boss.ts`: per-profile move selection (allowed moves, weights, follow-ups), drink/heal, teaching beats, long idle, Kagemaru's vanish/reappear, phase/health/posture reset and mood, and body-variant swap. `src/game/Game.ts`: starts each story fight with its profile (vitals, markers, arena/atmosphere mood, lanterns-out state), keeps the profile on retry (restarts that fight, not the chapter), preserves deathblow/posture/deflect and difficulty, applies phase-2 rise/C06/C07/END hooks, and adds a `simulate(seconds)` test hook for fixed-step headless fairness runs.
  - `src/chars/General.ts`, `SkinnedCharacter.ts`, `generalBuild.ts`, `Character.ts`, `Fighter.ts`, `FighterSlot.ts`, `animEvents.ts`, `skinnedConfig.ts`: body variants for the three bosses (procedural and skinned) plus the drink clips used by the boss recovery.
  - `src/world/Atmosphere.ts`, `src/world/Arena.ts`: per-boss atmosphere mood override and lanterns-out state.
  - `src/ui/Hud.ts`: teaching tip element used by the boss teach beats.
  - `src/main.ts`: `__duel.profiles`, `beginStoryFight`, `activeProfile` hooks for the browser checks.
  - `tools/fairness.mjs`: per-profile fairness checks (perfect, learner, casual, masher up to five tries), retry-restarts-same-fight and seen-cutscene-continue checks; waits for story reload readiness and prompt delay.
- **Checked:**
  - `npm run build` passed.
  - `DUEL_URL=http://localhost:5410/ node tools/fairness.mjs`: `ALL PASS` — baseline perfect/learner/casual/masher/ability checks, each profile (perfect wins without dying; learner wins; casual wins within 3 tries; masher loses or at most one lucky win in five), retry after defeat restarts Jinpachi (`state: fight`, `started: 1`, boss hp 100), and continue with C00/C01 seen skips scenes and starts Jinpachi.
  - `DUEL_URL=http://localhost:5410/ node tools/combat.mjs`: `ALL PASS (19)`.
  - `DUEL_URL=http://localhost:5410/ node tools/mech.mjs`: `ALL PASS`.
- **Not run:** real phone/touch (not part of this step); human playthrough of all three bosses and their teach/drink/vanish animations watched by eye (verified by simulation and typechecked hooks); voice lines and SFX/music work are later steps.
## Step 5: Voice generation and voice bus
- **Agent:** DeepSeek 4.1 Flash 12-14
- **Done:**
  - `tools/voice/make_voices.py`: offline generator reading `docs/dialogue.json`, synthesising with Kokoro-82M (Apache 2.0, preset voices) and writing `public/audio/voice/<id>.ogg` (mono 24 kHz OGG Vorbis, ffmpeg `loudnorm=I=-18:TP=-1.5:LRA=11`). Speaker settings from `docs/04-VOICE-AND-AUDIO.md`: REN `am_michael`/a/1.0; MASATORA `am_fenrir`/a/0.88 with pitch down 8% + short reverb; JINPACHI `bm_george`/b/0.92 with slight low boost; KAGEMARU `am_fenrir`/a/0.98 low-pass 5 kHz; NARRATOR and HOSHINO `bm_george`/b/0.85 with more reverb. Supports `--force` and `--only id,...`; writes `public/audio/CREDITS.md` with the model, voice and settings for every file.
  - Generated all 44 ids (33 cutscene lines plus 11 `b_*` barks), 1.1 MB total. Documented the Python 3.12 + `torch==2.7.1+cpu` setup in the script and git-ignored `.venv-voice/`.
  - `src/audio/mix.ts`: `setLevels` now scales the voice bus with the Effects slider (the existing voice bus, ducking and subtitle timing in `Audio.sayLine`/`cutscene.ts` were already in place from Step 2).
- **Checked:**
  - All 44 ids in `docs/dialogue.json` have `public/audio/voice/<id>.ogg`; every file probed with ffprobe for a valid 0.25–30 s duration.
  - `npm run build` passed.
  - Browser check against preview (port 5410): Story Mode started C00 and fetched `/audio/voice/c00_01.ogg`, decoded and playing on the voice bus (line duration 7.86 s, scene duck 0.4 ≈ −8 dB), subtitle shown; holding Enter skipped to the fight and stopped the line; setting Effects to 0.5 scaled the voice bus from 0.5 to 0.25; zero console/page errors.
  - `tools/combat.mjs`: `ALL PASS (19)`. `tools/mech.mjs`: `ALL PASS`.
- **Not run:** human listening pass over all 44 lines for pronunciation/emotion (Kokoro has no emotion control, so shouted lines are expected flat; Chatterbox comparison not done); real phone/touch; the `b_*` bark files are generated but not yet triggered by in-game events; SFX layering and music changes are Step 6.

## Additional request: resurrection cutscene and perfect-dodge animation
- **Agent:** DeepSeek 4.1 Flash 12-14
- **Done:**
  - Resurrection: two-stage `revive` state in `src/game/Player.ts` (`get_up` fit 1.35 s, then `reviveBurst`/`power_up` fit 1.15 s), camera-limited slow motion and letterbox (`CameraRig` revive mode, `barsTarget` 0.55), `Game.resurrect()` / `endReviveCam()` restoring camera/bars/slow time one tick after leaving revive, a short 0.6 s grace on natural completion, and a taiko/drum cue on the burst. `enter()` clears revive/grace/perfect state so it cannot carry into normal movement. The player still gets 50 HP, 0 resurrections, boss health/markers preserved, and a second death goes to defeat as before.
  - Perfect dodge: `Player` `perfect` state with a 0.45 s `draw` clip (procedural fallback in `Shinobi.ts`), armed by `Player.perfectDodge()`. `Game.nearMiss()`/`grabCheck()` detect a near miss during dodge i-frames, trigger a brief slow-mo (0.3 scale for 0.3/0.36 s), FX and the dodge accent; the player can cancel out into actions after 0.06 s.
  - Supporting clip config in `src/chars/skinnedConfig.ts`, spark/FX additions in `src/fx/Fx.ts`, and updated `dx`, `shinobi` clip fallbacks. Existing deflect, posture, deathblow, difficulty, controls and dodge i-frame mechanics are untouched (all combat/mechanics/fairness checks below pass).
- **Checked:**
  - `npm run build` passed.
  - Scripted browser checks against preview (port 5410): `/tmp/opencode/verify-revive.mjs` (resurrect enters stage 0 → stage 1 → move at 3.23 s, camera bars 0.55, slow 0.55→0.30→1.00, grace 0.6, camera/bars restored after leaving revive) and `/tmp/opencode/verify-features.mjs` (perfect dodge while invulnerable, slow-mo, prompt revival preserving boss HP/markers, second death defeat) passed; screenshots `/tmp/opencode/revive.png` and `/tmp/opencode/perfect.png`.
  - `DUEL_URL=http://localhost:5410/ node tools/combat.mjs`: `ALL PASS (19)`.
  - `DUEL_URL=http://localhost:5410/ node tools/mech.mjs`: `ALL PASS`.
  - `DUEL_URL=http://localhost:5410/ node tools/fairness.mjs`: `ALL PASS` after retuning Jinpachi (`vitality 3.0, tempo 1.1, gap 0.65`) and Kagemaru (`vitality 2.3, tempo 1.12, gap 0.65`) for the second life; full 20-seed sampling showed Jinpachi 3/20 masher wins and Kagemaru 1/20, with learners 3/3 and casual players winning both bosses.
- **Not run:** a human playing/watching the revive and perfect-dodge animations for feel (verified by deterministic scripts and screenshots only).

## Step 6: SFX layering and music changes
- **Agent:** DeepSeek 4.1 Flash 12-14
- **Done:**
  - CC0 recordings: verified licences on each source page (StarNinjas sword pack, Kenney Impact Sounds via CC0 mirror, artisticdude Swishes, Corsica_S snow/gravel footsteps, Vehicle Fantasy Weapons and Apparel) and built 40 OGG files in `public/assets/sfx/`: `clang_0..4`, `blockThud_0..3`, `whoosh_0..3`, `whooshHeavy_0..2`, `hitFlesh_0..3`, `snow_0..5`, `land_0..5`, `draw_0..1`, `sheathe_0..1`, `deathblow_0..1`, `guardBreak_0..1`. `tools/sfx/make_sfx.py` trims, fades, peak-normalises, converts to mono 44.1 kHz OGG Vorbis and enforces the 3 MB budget; the folder is 479 KB across 62 files (including legacy files), far under 3 MB.
  - `src/audio/samples.ts`: grouped recorded variants, random pick never repeating the same variant twice running, ±5% `playbackRate` jitter. `Audio.ts`: synthesized sound stays as fallback, and when a recording is loaded the synth layer plays reduced (roughly Q 0.3) under it for clang (+ring/plate), blockThud, whoosh/whooshHeavy, hitFlesh (+slice/plate), footsteps/land/dodgeLand, guardBreak and deathblow; new `draw()` and `sheathe()` methods (with sample + thin synth scrape), called on fight start (`beginIntro`, `startFight`) and victory in `finisher`, plus a subtle `draw` layer in `perfectDodge()`.
  - Music (`src/audio/music.ts`): added a quiet `cutscene` scene variation (54 bpm, no drums, koto theme an octave down, soft flute echo on long notes, dark pad) used over live fights while `Audio.cutscene(true)`; added per-boss drum kits in `BOSS_KITS` (jinpachi steady/heavy, kagemaru sparse offbeat/rim, masatora dense 16ths with big o-daiko) selected by `BossProfile.id` and `Audio.setBoss()`; `deathblow`/`finisher` hush the whole score to silence before the blade lands, with victory/defeat stings returning after.
  - `src/story/profiles.ts`: added `id` to each boss profile (jinpachi/kagemaru/masatora), plus the post-revive fairness tuning noted above. `tools/audio-render.mjs`: added draw, sheathe, perfectDodge, musicCutscene, musicDeathblowHush and the three boss-kit renders. `docs/CREDITS.md` and `public/audio/CREDITS.md`: credited every new source, author, URL, licence, source file mapping and processing step.
- **Checked:**
  - `npm run build` passed.
  - `node tools/audio-render.mjs`: `PASS` for all 52 cues including draw, sheathe, perfectDodge, musicCutscene, musicDeathblowHush, bossJinpachi, bossKagemaru and bossMasatora (no clipping, NaN or silence flags).
  - Browser check against built preview (port 5410): `window.__duel.game` audio start + fight loaded all 50 referenced `/assets/sfx/*.ogg` files across 15 sample groups with zero console/page errors; a story fight sets `audio.music.boss = "jinpachi"`, `cutscene(true)` switches the scene to `cutscene` and back to `fight`; all new cues executed without errors.
  - `DUEL_URL=http://localhost:5410/ node tools/combat.mjs`: `ALL PASS (19)`.
  - `DUEL_URL=http://localhost:5410/ node tools/mech.mjs`: `ALL PASS`.
  - `DUEL_URL=http://localhost:5410/ node tools/fairness.mjs`: `ALL PASS` (all three story bosses, retry and continue checks).
- **Not run:** live listening/quality review of the mixed recordings and new music variations by ear (headless Linux environment, no speakers); the offline `audio-render` check exercises the synth/music fallback paths because async sample decoding is not awaited before an offline render starts, while actual sample load/decode was verified separately in the browser check; real phone/touch.


## Step 7: Male player leftovers
- **Agent:** DeepSeek 4.1 Flash 12-14
- **Done:**
  - `src/audio/voice.ts`: player synthetic vowels switched from the old female formants to male `mHa` / `mHu` / `mA` (falling 650/650/700 Hz, 1200/800/1150 Hz, 2550/2350/2500 Hz) and player f0 contours lowered from 250–390 Hz to 96–180 Hz for attack, effort, hurt and exhale; boss voices unchanged.
  - All remaining “kunoichi/her/she” wording in source comments, tools and `ART_DIRECTION.md` replaced with Ren / he / him (audio, player, game, boss, camera, abilities, FX, skin config, mech tool, live-strip tool, retarget comment; the old rig filename itself is unchanged).
  - `README.md`: Ren named as the samurai, story/perfect-dodge summary, full credits (MIT code; Grab3D CC0 AI-assisted hero; Mixamo boss/clips; Kokoro Apache-2.0 voices; CC0 recorded SFX; browser-synth music and optional licensed `public/assets/music` track) with links to detailed credit files.
  - Reviewed every one of the 46 player clips in `?debug=anim` via rendered contact sheets (all clips at 8/35/65/92%, plus 18 combat/downed clips from both sides at close range). Found no armour self-clipping, but five downed/rolling clips sank 16–32 cm through the snow: `death`, `thrown`, `get_up`, `death_forward` and `roll`. Added `src/chars/groundLift.ts` (per-clip lift curves sampled from the lowest skinned vertex, folded around the existing ~3 cm boot depth) and applied it to the skinned model in `SkinnedCharacter.refresh()`, bringing those clips back to 0.04–0.05 m max depth (same range as standing boots).
- **Checked:**
  - `npm run build` passed.
  - Scripted browser check against preview (port 5410): all 46 player clips scrubbed in `?debug=anim`, skinned-vertex minimum height measured before and after the lift fix; after the fix the deepest point in any clip is 0.05 m (downed poses) versus 0.03–0.04 m for standing clips. Contact sheets inspected in `/tmp/opencode/animclose/` and `/tmp/opencode/animzoom/`; post-fix downed sheet in `/tmp/opencode/animclose/fixed.png`.
  - `node tools/audio-render.mjs voiceAttack voiceHurt voiceKiai battleCry`: `PASS` (no clipping, NaN or silence; voiceAttack peak -14.7 dB, voiceHurt -17.1 dB).
  - `DUEL_URL=http://localhost:5410/ node tools/combat.mjs`: `ALL PASS (19)`.
  - `DUEL_URL=http://localhost:5410/ node tools/mech.mjs`: `ALL PASS`.
- **Not run:** a live listening check of the male-synth player voice and a human by-eye playthrough of the animations (contact sheets and deterministic audio/browser checks only).


## Step 8: Rename title and leftover text sweep
- **Agent:** DeepSeek 4.1 Flash 12-14
- **Done:**
  - Renamed the remaining old title `雪刃` to the game title `十冬` on the C00 prologue title card (`src/story/shots.ts`) and in the story/cutscene docs (`docs/01-STORY.md`, `docs/03-CUTSCENES.md`).
  - Full-repo sweep for gendered player text and old-title leftovers: no `her/she/kunoichi` UI strings or dialogue remain in `src/`, `index.html`, `README.md`, `src/story/dialogue.json`, `docs/dialogue.json` or public files (the remaining matches are the old source rig filename `assets_src/kunoichi-player.glb` used by `tools/retarget_hero.mjs`, a fallback-model path in `tools/blender/char_map.json`, and the historical notes in `docs/05-PLAN.md`). Title screen already used 十冬 / TEN WINTERS; README credits were finished in Step 7.
- **Checked:**
  - `npm run build` passed.
  - `DUEL_URL=http://localhost:5410/ node tools/combat.mjs`: `ALL PASS (19)`.
  - `DUEL_URL=http://localhost:5410/ node tools/mech.mjs`: `ALL PASS`.
- **Not run:** an in-engine playthrough of the C00 title card (verified by source and build only).


## Step 9: Touch controls
- **Agent:** DeepSeek 4.1 Flash 12-14
- **Done:**
  - `src/ui/TouchControls.ts`: on-screen overlay for phones and tablets. A left virtual stick (deadzone 0.12, clamped radius) writes `Input.setTouchAxis` (up = forward); dragging the open screen feeds `Input.addLook` for the camera; a 2×2 pad has Dodge, Jump, Guard (tap on impact to deflect, hold to block) and Strike (hold for a charged cut); a small row has Heal, Lock, and abilities 1–3. Each button presses/releases the real `Action` through `Input`, so deflect timing, anti-mash, guard hold and movement semantics are unchanged. Clear on blur and when the fight ends; safe-area insets and responsive sizes for landscape/portrait; `?touch=1` forces it on, `?touch=0` disables it, and a coarse/no-hover pointer, any touch points, or the first real touch switches it on automatically (`body.touch`).
  - `src/core/Input.ts`: virtual stick axis folded into `axis()` and reset in `releaseAll()`; `addLook()` applies drag sensitivity; touch/pen taps confirm prompts (title "tap to begin", death/defeat/victory) through per-pointer `Touch<id>` sources, ignoring taps on menus, options and touch controls; touch codes count as confirm for both "any" and "menu" prompts.
  - `src/ui/Hud.ts`, `index.html`, touch CSS: title difficulty options react on `pointerdown` (tap selects without starting the fight); touch sizing for settings, home and cutscene choices; desktop key table, title difficulty hint and cutscene skip hint hidden on touch; HUD moved clear of the controls; viewport adds `viewport-fit=cover`.
  - `src/main.ts`: mounts the touch controls and exposes `window.__duel.touch`. `README.md`: phone/tablet support and control summary.
- **Checked:**
  - `npm run build` passed (only the existing chunk-size warning).
  - Scripted mobile Chromium check against preview (port 5410, `hasTouch`/`isMobile`, `/tmp/opencode/touchcheck.mjs`): 14/14 passed — auto-detect, `?touch=1` and `?touch=0`; overlay hidden on title and shown in fight; tap on title starts the fight; all 9 buttons feed press/release (attack holds); stick up/right moves the player and resets; dragging turns the camera; guard tap gives full window at first and shrinks on the third quick tap (0.25 → 0.25 → 0.25 → 0.22), a timed tap deflects the overhead, held guard blocks; touch taps answer death and defeat prompts; all controls in view with 52 px main / 40 px utility targets, clear of HUD in 844×390 and 390×844; zero console/page errors.
  - `DUEL_URL=http://localhost:5410/ node tools/combat.mjs`: `ALL PASS (19)`.
  - `DUEL_URL=http://localhost:5410/ node tools/mech.mjs`: `ALL PASS`.
  - Title mouse/keyboard path rechecked with `?duel`: clicking each difficulty option selects without starting, Enter starts on the chosen preset, KeyJ starts a newly chosen preset, zero errors.
- **Not run:** real phone/tablet touch test and human touch-feel review (no physical touch device in this environment; verified only with emulated touch events and geometry checks); `tools/menu.mjs` and `tools/difficulty.mjs` were attempted and fail on the pre-existing Home menu (`body.home` hides the title before a menu choice), not on this step's changes; the same checks pass on the title once home is skipped with `?duel`.

## QA pass: ground, power-up, opening duel, acted voices
- **Agent:** Claude Sonnet 5.6
- **Done:** snow/tile overlap fixed (`SnowField.ts`, `Arena.ts`); cinematic for ability 1 (`Game.ts`, `CameraRig.ts`, off in `tools/mech.mjs`); opening duel `C00D` with moving actors and blade beats (`shots.ts`, `Game.moveCutscene`); 14 lines polished, new `b_ren_surge`, boss start/win barks wired; all 45 voice files regenerated with Chatterbox (`tools/voice/make_voices_emotion.py`); close-up framing and speaker name fixed.
- **Checked:** `npm run build`; `tools/combat.mjs`, `tools/mech.mjs`, `tools/fairness.mjs` all pass; screenshots of the ground, power-up and duel; voice words checked by Whisper.
- **Not run:** listening to the voices; frame rate; a human playthrough.

## Sprint pose, petals, sprint lens, cutscene camera fixes
- **Agent:** Claude Sonnet 5.6
- **Done:** ninja blade carry while sprinting (`SkinnedCharacter.applySprint`); drifting plum petals (`fx/Snow.ts`); wider lens while sprinting; Ren close-ups filmed from the front, right boss body per scene, Kagemaru camera moved out of the cloak; cheaper wear shader.
- **Checked:** build, `tools/combat.mjs`, `tools/mech.mjs`, `tools/fairness.mjs`; screenshots.
- **Not run:** human play check of the sprint feel.

## Wet reflections, motion blur, grass, leaves, close shadows
- **Agent:** Claude Sonnet 5.6
- **Done:** `render/ScreenFx.ts` (screen space reflection in rain, camera motion blur), `world/Foliage.ts` (grass, maple leaves), sun shadow box that follows the fight (`Arena.focusShadows`, not true cascaded shadow maps), four settings toggles, larger petals.
- **Checked:** build, combat/mech/fairness tests, screenshots night and rain, frame time on this laptop.
- **Not run:** human play check.

## Mixamo sword clips on the hero
- **Agent:** Claude Sonnet 5.6
- **Done:** `tools/retarget_hero.mjs` reads skeleton-only FBX from `assets_src/mixamo/` (git-ignored); hero attack1-3, block and block_impact now use Great Sword mocap; the added body twist on attacks was removed.
- **Checked:** build, combat and mech tests pass; screenshots of the three swings and the block.
- **Failing:** `tools/fairness.mjs` "mashing + every ability still loses": the masher won 2 of 5 (allowed: 1). Balance not retuned yet.
- **Not run:** human play check.

## Cutscene, sound and death pass
- **Agent:** Claude Sonnet 5.6
- **Done:** sparing kneel in story finishers and defeat scenes (fixes the fall / get-up replay); captured swings no longer overwritten by arm steering (hits still use the procedural blade); Mixamo death clip on the hero, blood burst and landing snow burst; cutscene key light, blade hidden in Ren close-ups; duel and ending shots reframed; master, voice and music louder; audio context resumes on any press.
- **Checked:** build; combat, mech and fairness all pass; screenshots of all cutscenes and the death; headless audio meter shows signal and voice files loading.
- **Not run:** listening on real speakers; human play check.

## Sound warning, floor, sword, posture, dash
- **Agent:** Claude Sonnet 5.6
- **Done:** mute lasts one visit and an on-screen badge explains silence; fighting floor is one continuous snow layer with painted wear (no tile/snow shimmer); more detailed katana; upright hand-authored guard and block hit; captured cuts straightened at the spine; directional Mixamo dodges with sword arms plus blur/burst; cutscene actors walk/run while they travel.
- **Checked:** build and the three test tools; audio meter in Playwright Chromium and Firefox; screenshots of guard, cuts, dash, floor, opening duel.
- **Not run:** listening on real speakers; the user's Zen browser; human play check.

## One sky, final bow and death
- **Agent:** Claude Sonnet 5.6
- **Done:** story arenas and cutscene shots no longer force their own time or weather (player's setting, or one running cycle with a random start); final blow plays a sink-to-one-knee before C07; choosing End now kills him (falls when the blade comes out, lies dead in C08B).
- **Checked:** build, three test tools, headless playthrough of the chapter 3 ending with End, screenshots.
- **Not run:** the Spare branch played through; human play check.

## Continuous song, key mapping
- **Agent:** Claude Sonnet 5.6
- **Done:** the soundtrack keeps playing across cutscenes; Settings → Controls remaps keys and mouse buttons (saved locally; Escape, M, O, Ctrl, Meta, F-keys reserved).
- **Checked:** build, three test tools, headless check that the song starts once and that rebinding works.
- **Then:** title controls list, ability labels and tutorial tips follow the mapping; README screenshots added in `docs/screenshots/`.

## Performance pass
- **Agent:** Claude Sonnet 5.6
- **Done:** snow floor mesh reduced (887k to 782k triangles per frame in the measured view); phones, tablets and entry-level graphics start on Low; Low keeps the fight-sized shadow box; weak laptops may render down to 60%, dense screens not below 75%; Auto drops to Low if still under 38 fps at the smallest size.
- **Measured (Iris Xe, 1280x720, another game running in the browser):** Low at 65% about 17 ms a frame; emulated phone 844x390 held 60 fps. Per-feature timings varied too much to compare.
- **Not run:** real phone or weak laptop; the automatic drop to Low.

## Scenery and power-up
- **Agent:** Claude Sonnet 5.6
- **Done:** mountains are dark silhouettes on every side; the parapet now surrounds the roof; power-up mid-swing drops to guard and raises the blade (new hand-authored `power_up` clip) as the curse ignites.
- **Tools:** Blender 5.2.6 unpacked in `~/Development/blender-5.2.6-linux-x64` (not yet used for game assets).
- **Checked:** build, three test tools, screenshots.
- **Not run:** human play check.

## Places, gate and HUD
- **Agent:** Claude Sonnet 5.6
- **Done:** three story places (gate, bamboo way, keep) from Blender-built pieces; gate opens after Jinpachi and at the spare ending; prologue filmed at the gate; location title cards; four new voiced lines (Chatterbox); sharp mountain silhouettes; new parapet; health bars at top (desktop); off hand stays on the hilt; teaching hint styled and centred (it had no style before).
- **Checked:** build, combat/mech/fairness tools, screenshots, click-through from the menu into the first fight.
- **Not run:** human play, listening to the voices, full playthrough of all chapters, phone check of the new places.
- **Not done:** sword swings were not re-animated in Blender; existing voice lines were not re-recorded.

## Swings, mouths, sky
- **Agent:** Claude Sonnet 5.6
- **Done:** three cuts and guard keyframed in Blender (`tools/blender/swords.py`); speaking characters move their mouths with the recording; heaped clouds and distant black bird flocks; scanned stone, plaster, timber and tile on the story sets; gate banks rebuilt solid; keep raised to ground level in the gate and grove; motion blur is a 0-100% slider; cutscene shots split so the speaker is on screen; Jinpachi/Masatora lines play before the fall.
- **Checked:** build, combat/mech/fairness, screenshots of swings, mouths, sets and every cutscene shot.
- **Not run:** human play, listening to voices with mouths, phone performance.
- **Not done:** new voice generator (Krea speech models need a paid plan).

## Walking the story
- **Agent:** Claude Sonnet 5.6
- **Done:** after Jinpachi and Kagemaru there is no cutscene: the gate opens and the player walks to the next duel, hearing the lines on the way; both endings stay on the keep roof (Masatora speaks before the finisher, then lies dead); player health back to bottom-left; previous captured swings restored (Blender swings dropped on owner feedback); guard no longer bends the trunk at contact; voice sheet and importer for takes made in Krea.
- **Checked:** build, combat/mech/fairness, headless walk of both roads, headless End ending.
- **Not run:** human play, Spare ending after the change, touch controls while walking, phone.
- **Known:** one boss model, so the beaten man is gone from view while his words play on the road; the free camera can clip the gate passing through.

## Walk, cutscene, duel
- **Agent:** Claude Sonnet 5.6
- **Done:** narrator, then the player walks up to the gate, cutscene, duel, aftermath cutscene, walk, next cutscene, duel. Continue resumes on the road before the saved chapter. Paved road, red maples, rocks and lanterns (Blender); gate sound; CC0 recordings for sword, clash, flesh hit; hero mesh 45k to 110k triangles with 2048 textures; automatic resolution floor 0.82.
- **Checked:** build, combat/mech/fairness, headless play of chapter 1 and 3 openings and both roads.
- **Not run:** human play, listening to the new sounds, frame rate on the weak laptop or a phone.
- **Not done:** new stances or swing clips from the reference video, mist, boss model detail.

## One connected road, afterimage, mist, armour
- **Agent:** Claude Sonnet 5.6
- **Fixed:** after an aftermath cutscene the game had lost which place the player was in, so no gate opened and the next stage simply appeared. Road lamps moved off the walkway.
- **Done:** gate yard, bamboo way and keep court stand in one line, with a second gate; no teleport between them (the third duel is now at the foot of the keep, one voice line re-recorded). Perfect dodge: longer slow motion, blurred afterimages, counter-slash clip. New Mixamo stance. Ground mist. General: tassets, shin guards, straw hat and gourd for Jinpachi.
- **Checked:** build, combat/mech/fairness, headless walk of the whole road, captures of the dodge and the three bosses.
- **Not run:** human play, frame rate on the weak laptop or a phone, listening.
- **Not done:** new attack swings (the three in use are already great-sword captures); collision with trees and lamps inside a yard.

## Waiting bosses, pines, Escape, lighter effects, depth of field
- **Agent:** Claude Sonnet 5.6
- **Fixed:** on the road the next boss ran the combat AI, walked out to the gate and could be walked through; he now waits in place.
- **Done:** painted-needle pines; Escape opens settings (replaces O), including when the browser frees the mouse during play; fewer and dimmer curse and rage particles, less heat shimmer and colour fringing; depth of field, shallow in scenes, far-only in play, with a setting (off on Low).
- **Checked:** build, combat/mech/fairness, headless captures, Escape open/close by keyboard.
- **Not run:** frame rate on the weak laptop, Escape with a real captured mouse, human play.

## Sheathed sword, wrists, new script and voices
- **Agent:** Claude Sonnet 5.6
- **Done:** sword rides in the hip scabbard outside fights, with a reach to draw and return it (walk, cutscenes, duel start, victory); unarmed idle, walk and run clips (Mixamo); walk is calm, the dodge key runs. Wrists limited when drawn (hit detection keeps the captured pose); off hand kept on the hilt; fainter swing trail. Dialogue rewritten; voices regenerated with Qwen3-TTS VoiceDesign.
- **Checked:** build, combat/mech, headless captures of draw, sheathe, walk, run and a chapter.
- **Not run:** human play; nobody has listened to the new voices (checked only by speech-to-text).
- **Not done:** footstep timing on the new walk and run is estimated.

## Walk, build, scabbard line, dialogue pauses, low-end speed
- **Agent:** Claude Sonnet 5.6
- **Done:** unarmed walk replaced ("Walking With A Swagger" was wrong; now Mixamo "Male Standard Walk"); shoulders drawn wider and arms/legs held off the centre line; sheathed hilt lined up with the scabbard; long quiet stretches cut out of the voice files and silent shots shortened; Low preset now uses diffuse-only scenery, no shadows or glow, less snow and a smaller render size, and is the Auto choice for Intel Iris/UHD graphics.
- **Measured:** headless, this laptop (Iris Xe), 1280x720 window, uncapped: Medium about 10-13 fps, Low about 26-39 fps (readings vary run to run).
- **Not run:** human play; no phone tested.
