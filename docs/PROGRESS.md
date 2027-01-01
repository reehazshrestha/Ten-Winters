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

## Hero build, stance, sprint, footfalls
- **Agent:** Claude Sonnet 5.6
- **Done:** hero mesh thickened about its own bones (arms, legs, chest, neck) in `tools/retarget_hero.mjs`, joints unmoved; unarmed idle is now Mixamo "Standing Idle" (Unarmed Idle) and the calm run is Mixamo "Standard Sprint"; snow kicked up by footfalls, breath in the cold, a glint on the draw, lean into fast turns. New contact-sheet tool `tools/posesheet.mjs`.
- **Checked:** build, combat, mech and fairness tools, front/side/back captures before and after, live captures of walk, sprint and idle.
- **Not run:** human play; the draw glint, breath and turn lean were not captured; phone and frame rate not checked.
- **Not done:** boss model unchanged; no new model generated with Tripo or Krea.

## Impacts, walk speed, Tripo hero
- **Agent:** Claude Sonnet 5.6
- **Done:** cut-line, flash and snow burst on every blow that lands on either fighter; unarmed walk slowed to 1.4 m/s and both calm clips played at their measured ground speed so the feet slide less. A broad-built hero was generated and rigged in Tripo (model `01a2cb1e-be87-7a01-9f1a-f905ccb05a1b`, Mixamo naming); it is **not in the game**: the Tripo plan does not include model export.
- **Checked:** build, combat and mech tools, one capture of the impact effect.
- **Not run:** fairness tool after the impact change, human play, walk viewed in motion after the speed change.

## Owner's new characters and gate
- **Agent:** Claude Sonnet 5.6
- **Done:** the owner's Tripo models are in the game: hero, one body per boss (Jinpachi, Kagemaru, Masatora; Duel Mode uses Masatora) and the gate with swinging doors. They came without skeletons, so they are rigged by `tools/blender/rig_tripo.py` and rebuilt with `tools/blender/build_bodies.sh` (cache made by `prep.py` and `norm.py`). Unarmed walk and stance are new hand-authored clips. Walk clip speed set to 1.2 m/s.
- **Checked:** build; combat, mech, fairness and skin-smoke tools pass. Headless captures of hero poses (front, side, back), the three bosses, the gate shut and open, Duel Mode and the walk in play.
- **Limits:** the hero's model has the left hand resting on the swords, welded to them, so that arm does not move and he holds the sword in the right hand only. Weighting is automatic; armour can stretch in wide poses. The new bodies have no mouth movement or cape and scarf cloth.
- **Not run:** human play; frame rate (the new models are heavier); phones; Tripo licence not checked.

## Torn armour fixed, new final boss
- **Agent:** Claude Sonnet 5.6
- **Cause:** `tools/blender/prep.py` decimated meshes that were split along texture seams, leaving each body in hundreds of loose pieces with cracks that opened in motion.
- **Done:** weld before decimating; weights now come from Blender bone heat; arms are parted from the trunk only where fused; new T-pose model (owner's download) is Onikage Masatora and so also Duel Mode, its sword cut away. `tools/bosssheet.mjs` added. UniRig not used: it needs an NVIDIA GPU and this laptop has Intel graphics.
- **Checked:** build, mech, fairness and skin-smoke pass; headless captures of the three bosses and the hero. **One combat check fails:** Masatora's blade tip moves 64 cm in one step on recoil (limit 62, his own strikes run 50-68) since the new model; hit timing does not use this blade.
- **Not changed:** the attack and movement clips themselves.
- **Not run:** human play, frame rate, phones.

## Tripo-rigged final boss
- **Agent:** Claude Sonnet 5.6
- **Done:** Masatora is built from the owner's rigged export (`newsamuraiwithrig.glb`), keeping its joints and skin weights (`tools/blender/from_rig.py`); the sword modelled in his hand is cut away.
- **Checked:** typecheck, build, mech, fairness and skin-smoke pass; headless captures of idle, walk, attack, hit and death.
- **Two combat checks fail on this body:** recoil blade tip moves 90 cm in one step (limit 62); after some overhead and leap guards his drawn blade goes 13 cm into the player (limit 12). Limits left unchanged.
- **Not run:** human play, frame rate, phones.

## New hero and katana
- **Agent:** Claude Sonnet 5.6
- **Done:** hero rebuilt from `newplayer.glb` (its Mixamo rig kept; scabbard made rigid to the hips; fists parted from the thighs they were modelled against); the red katana is the hero's and the purple one the bosses', blade length matched to hit reach; loose scraps removed from Jinpachi and Kagemaru.
- **Checked:** typecheck, build, mech, fairness, skin-smoke pass; headless captures of hero and boss block and attack poses, and of draw, attack and guard in live play.
- **Still failing:** the same two combat checks on Masatora (recoil tip step 90 cm, guard depth 13 cm).
- **Not run:** human play, frame rate, phones.

## Walk, run and hero wrists (Claude Sonnet 5.6)

- Walk and run recreated by hand from the owner's `walk.mp4` and `run.mp4` (video holds no bone data, so nothing was imported): `calm_walk`, `calm_run`, and `run` with the sword drawn. Run speed is now 4.15 m/s.
- Twisted hands: the arm now rolls with its hand in the retarget, and any remaining roll over 32 degrees goes into the forearm. Measured before: up to 180 degrees; after: at most 32.
- Checks: tsc, vite build, mech, fairness, skin-smoke (14) pass. Combat: 1 failure, recoil pop on Masatora, 89 cm (limit 62).
- Not run: live play of the new walk/run, frame rate, phones.

## Running redone (Claude Sonnet 5.6)

- The owner rejected the hand-keyed run. `calm_run` and `run` are back on the earlier captured clips (speeds 4.7 and 5.5 m/s), with the trunk reworked in `tools/retarget_hero.mjs`: less chest twist, steady forward lean, head up. Sheathed run also has new arm swing with relaxed fists. The hand-keyed walk stays.

## Plan step 7 — hero body control and sheathed running (2026-12-31)

- **Agent:** Codex (GPT-6).
- **Analysis:** procedural arm corrections were not saved/restored before the next mixer sample; stacked corrections were restored in forward order, leaving an intermediate pose behind. The off-hand CCD reach could fold the elbow, and execution IK could repeatedly turn the spine. Skill 1 reused a block-impact recoil rather than a deliberate casting pose.
- **Changed:** restore stacked corrections in reverse order; save the hero's arm/spine pose before IK (including recoil), restore before contact rewinds and debug scrubs, and save bone kicks. Hero arm IK has limits relative to the sampled pose, with at most 0.12 rad correction per spine joint; the off hand uses a two-bone reach with an elbow plane and a 97% reach limit. The solver no longer copies the sword arm's rotation directly to the hero's off arm. Boss arm handling retains its existing behavior.
- **Running:** sheathed running keeps the captured legs and drives the arms against their own leg's stride, with bent elbows, low shoulders, body-scaled reach and outward/backward elbow poles. The correction fades with the run action's weight.
- **Skill 1:** presents the blade using `block` over the 0.42 s cast instead of `block_impact` recoil; gameplay timings, curse effects and cooldowns are unchanged.
- **Checked:** TypeScript (`node node_modules/typescript/bin/tsc --noEmit`) and production Vite build pass. `pnpm` is unavailable in this shell; Corepack stalled, so the build script's two commands were run directly. `tools/body-control.mjs`: all 13 real-hero checks pass (skill, three swings, both execution clips restore exactly and render reversibly; one second of sheathed running stays finite with bent elbows). `tools/skin-smoke.mjs`: all 14 pass on a fresh dev server (the first attempts hit a stale Vite dynamic-import cache). `tools/mech.mjs`: all pass again after the final skill clip change. Inspected headless captures of sheathed running, the first skill, attack 2 and finisher poses.
- **Combat:** final hero-control combat run has the previously documented single Masatora recoil failure: 89 cm tip motion in one step (62 cm limit). All other checks pass, including spark alignment and guard clearance. The limits were not relaxed.
- **Not run:** a human playtest, full cutscene review in motion, phone testing, or performance benchmarking. Sampled pose captures are not a full animation review.

## Plan step 7 follow-up — deformation rig and the actual skill cinematic (2026-12-31)

- **Agent:** Codex (GPT-6).
- **Correction to the earlier approach:** the prior arm overlay and short `curse` mapping did not address normal skill-1 playback. With cinematics enabled, `Game.beginSurge` replaced the cast with guard and resurrection clips. The earlier mechanics tests disabled that path. Live keyboard play reproduced it. The prior running-arm overlay has now been removed.
- **Rigging:** rebuilt `player.glb` with six graduated forearm twist joints through `tools/rig_controls.mjs`. Forearm skin weights interpolate between adjacent controls, separating elbow swing from axial roll instead of twisting one forearm bone. No influence weight was trimmed on this build. The hand remains attached to the distal twist joint. Fixed runtime wrist decomposition to `twist * swing`, so transferring axial roll to its parent preserves the hand orientation when bend is also present; render restoration includes the real off-hand forearm and the twist joints.
- **Running:** retained the captured unarmed full-body motion without the retarget's sword-grip/elbow corrections or independent hand targets. Removed the trailing-arm sprint overlay as well. Explicit running now follows actual translation speed; the sheathed clip's measured low-foot backward speed is about 5.1 m/s. Retained bounded captured pelvis weight transfer (measured 2.1 cm, limit 4.5 cm) with zero accumulated root drift.
- **Skill 1:** authored a short `curse` and a dedicated `curse_surge` on the control rig. Normal first/repeat casts use one continuous 2.2/1.1 s planted presentation, rather than resurrection poses. Ignition occurs at the cinematic beat, and the shot returns directly to movement without replaying the short cast. Near-range surge camera stays to one side so the boss does not obscure the casting arms. Added procedural fallback clips too.
- **Played and inspected:** used the project's Chromium harness to enter Duel Mode through its menu, hold W/Shift, release movement and press 1 on the live loop, then run with the sword sheathed in the actual road-travel state. Captured and inspected live screenshots and eight-frame gameplay sheets for running and the full skill cinematic. The browser host was unavailable, so this was keyboard-driven headless Chromium, not a manual desktop session. `tools/body-playtest.mjs` reproduces the playthrough; final captures are `shots/body_final_live_*.png`, `shots/body_final_run_sheet.png`, and `shots/body_final_curse_sheet.png`.
- **Verified:** TypeScript and production Vite build pass using the build script's commands directly. `pnpm` is still unavailable; the explicit Corepack pnpm build stalled and was cancelled. Offline `tools/rig-check.mjs`: valid inverse binds and normalized skin weights on 12,756 vertices; factoring preserves hands/feet/head in seven existing combat clips (maximum matrix component error about 2.5e-7), and run/cast tracks have no tested frame flips. `tools/wrist-check.mjs`: 12 roll/bend combinations preserve hand orientation and are idempotent; bend/roll caps use the distal control without rotating the elbow. Final `tools/body-control.mjs`: all 25 checks pass, including cinematics enabled with bots disabled, first/repeat cast completion, planted feet (about 3e-6 m joint drift), close-range camera clearance, render reversibility and run speed/sway. Mechanics all pass; skin smoke all 14 pass during this pass. The final wrist/camera changes were also checked by the focused wrist/body tools and live captures.
- **Remaining:** combat still has its previously recorded Masatora recoil failure (89 cm blade-tip step against the 62 cm limit); every other combat check passes. No threshold relaxed. No full boss playthrough, human animation sign-off, phone test or FPS benchmark. The changes improve the rig and the tested motions; test success alone is not a claim of finished animation quality.
- **Maintenance:** see `docs/ANIMATION-RIG.md` for the rig hierarchy, rebuild procedure, cinematic paths and Blender/Three.js references.

## Plan step 7 — off-hand, clothing, dialogue and source quality (2027-01-01)

- **Agent:** Codex (GPT-6).
- **Off-hand:** sprinting releases the left hand; two-handed states blend into a palm target calibrated from the supplied knuckles and the actual sword socket. A bounded swivel selects a reachable wrist orientation around the handle, with an elbow pole and wrist limits. Recoil clears stale grip state. Corrected twist-weight placement to use inverse-bind/dequantization space. All four character rigs now have forearm twist controls. Closed the drawn-run loop.
- **Speech:** added localized jaw/lower-mask morphs to the supplied heads and an opening treatment for the exposed mouth. The actual voice analyser drives only the speaking actor through the typed Fighter interface. This is audio-amplitude jaw movement, not phoneme visemes.
- **Geometry:** retained disconnected source components, including enemy hand/armour parts; protected the hand when removing the modelled weapon. Rebuilt the two unrigged enemies with roughly 280k-triangle display meshes and baked surface weight transfer. Split fused limb/body contacts and capped their undersides separately. The first wrapped version still visibly stretched gauntlets and clothing; rendered review caught that defect. A broad replacement of torso weights also performed poorly and was discarded. Final `smooth-skin.mjs` regularizes adjacent surface weights across UV splits within each limb family, without changing positions or texture bytes. It is included in the rebuild pipeline.
- **Measured repair:** at attack1 / 0.55 s, edges exceeding 5x their rest length and 6 cm fell from 2,590 to 2 on Jinpachi and 671 to 13 on Kagemaru. At attack2 / 0.30 s the final meshes have 2 and 20 such edges respectively. These are diagnostic samples, not a guarantee of perfect deformation in every frame. Inspected final game-rendered idle/two attack poses for all four characters (`shots/character_smooth_*.png`) and close/open talking faces. Jinpachi's large white gauntlet shards and waist tethers are substantially reduced in these poses. Some residual cloth/gauntlet deformation remains; baked skin wrap does not provide cloth collision or simulation.
- **Quality:** restored native source PBR image bytes, including 8K base colours and 4K normals/material maps; removed implicit texture shrinking from rebuild tools. Reused identical sword texture objects on the GPU. Final asset-integrity check passes for the hero, Jinpachi, Kagemaru, both swords and gate: exact original image bytes, valid skin weights, and no arm/body bridge faces on the separated meshes. Masatora's original source was in a temporary cache that no longer exists after the environment restart, so the repeat check explicitly skips that source; its native texture check passed before the restart. Its original smooth shoulder skin is intentionally retained.
- **Verified:** TypeScript, production Vite build, 12 wrist roll/bend tests and `git diff --check` pass. The build also passed through pnpm before the environment restart; the latest Corepack pnpm attempt stalled and was cancelled, then the build script's TypeScript/Vite commands passed directly. Before restart, all 25 body-control checks and the full off-hand/face/recorded-dialogue checks passed. Live keyboard play entered Duel Mode, ran drawn and sheathed, and cast skill 1 (`shots/body_assets_final_*`); this was headless Chromium on the actual game loop, not a human desktop playtest.
- **Limits:** native-map GPU memory/FPS and phones have not been benchmarked. No full boss playthrough or full execution-cutscene animation sign-off. The previously documented Masatora 89 cm recoil blade-tip step (62 cm limit) remains outside this repair.

- **Final repeat verification:** after the enemy smoothing pass, `tools/character-check.mjs` passes all five off-hand states, all four visible face/lower-mask morphs, and all four recorded-dialogue speaker-routing checks. The six available original-source comparisons pass again; the missing temporary Masatora source is explicitly skipped.
- **Final mechanics:** `tools/mech.mjs` passes after restarting the stopped dev server; no mechanics threshold was changed.

## Plan step 7 — gameplay-video commander gait and preset graphics (2027-01-01)

- **Agent:** Codex (GPT-6).
- **Reviewed:** the owner's 89-second `game.mp4`, including the early travel/run and dialogue/combat sections. Extracted silent overview and movement contact sheets into `shots/game-review/`. The standing/walking foot targets added toe-out to an already outward-facing bind pose; arm targeting also left both hands too far forward during running.
- **Locomotion:** `tools/commander-motion.mjs` now authors the sheathed idle/walk and refits both run clips to the actual skeleton. Feet stand/walk about 20.6 cm apart, with approximately 1.4 degrees toe-out; knees use a forward bend plane. Run retains captured leg motion, with bounded foot pitch and about 1.9 degrees maximum measured toe-out. Shoulders drive opposing arm swings with a consistent elbow bend; hands remain neutral to the forearm. Upright carriage, controlled forward lean and exact loop closure replace the wide stance and loose hand targets. Runtime stride calibration now uses measured low-foot backward speeds (4.59 m/s sheathed, 3.81 m/s drawn). The rebuild retargeter invokes the same motion processor.
- **Rig/deformation:** runtime excess wrist roll now spreads over all three sibling forearm controls, rather than concentrating at the distal control. Render restoration includes each affected helper. Added fitted dark torso/sleeve/glove/leg underlayers (11 pieces per body) to cover see-through scan openings beneath the supplied armour. Original armour surfaces and textures remain intact. These underlayers are not a watertight retopology or a cloth collision system; some existing enemy cloth clipping remains.
- **Graphics presets:** added Texture detail to the settings menu and named presets: Low 1K, Medium 2K, High 4K, Ultra up to native 8K, capped by hardware. Filtering scales with the budget and hardware capability. Original decoded images are retained so raising quality restores original detail; newly loaded characters and gate textures inherit the current budget. This changes runtime texture sizes, not the supplied image bytes in the GLBs. CPU memory/download costs of retaining originals still need separate measurement.
- **Cutscenes:** automatic render scale uses a preset-derived cinematic size and restores the prior adaptive gameplay scale afterwards; explicit render-resolution overrides remain honoured. Close shadows follow the cinematic view target. The lens focuses between chest and face with a wider sharp range and less background blur, retaining armour detail.
- **Rendered regression found and fixed:** repeated preset changes exposed entirely transparent postprocessed frames while the raw scene remained correct. N8AO's full-screen colour-copy material had depth testing enabled, so a fresh composer output depth buffer could reject the whole blit. Disabled depth testing/writing on that copy. A proposed warm-up workaround was removed; no extra full-frame render remains.
- **Verified on the final code/assets:** actual **pnpm build** passes using the cached pnpm CLI; TypeScript and `git diff --check` pass. Offline rig check: six twist joints, valid inverse binds, 12,988 normalized skinned vertices, tested run/cast tracks without frame flips. All 12 wrist roll/bend cases pass. The sampled final sheathed run at 0.30 s has zero diagnostic edges exceeding both 5x rest length and 6 cm. Available original-source integrity checks pass again; the temporary original Masatora source remains explicitly skipped as documented above.
- **Gameplay/body checks:** all 25 body-control checks pass on the final motion asset, including first/repeat skill cinematics and render reversibility. Entered Duel Mode with real keyboard input, ran drawn, cast skill 1 and travelled sheathed; inspected `shots/body_commander_final_*`. Mechanics checks all pass during this pass; the final subsequent change was the isolated AO colour-copy material fix, verified by rendered preset tests.
- **Final rendered checks:** `tools/preset-probe.mjs` passes all six Low → Medium → High → Ultra → Low → High transitions, checking nonblank postprocessed pixels and no lost GPU context. `tools/commander-check.mjs` passes gait alignment/continuity, 1K → 2K → 4K → 8K → 1K restoration and cinematic scale restoration (1.0 back to 0.55 in the test). It also captures nonblank front/side idle, walk and run sheets from the game canvas. Inspected the final `shots/game-review/commander_*.png` and Ultra armour capture. The final measured walking/running hand frame changes are about 0.011/0.070 rad at 120 Hz.
- **Not run:** human desktop animation sign-off, a complete boss/execution playthrough, phone testing, or an FPS/VRAM benchmark. The previously recorded Masatora recoil pop is still outstanding.

## Plan step 7 — relaxed walking and continuous-motion stability (2027-01-01)

- **Agent:** Codex (GPT-6).
- **User correction:** the walking legs were acceptable, but the shoulder/hand carriage still read as attention posture; the running head/hands and cutscene actors were reported to shake. Retained the walking leg recipe and increased arm clearance, elbow relaxation and opposing arm swing, with gentle chest counter-rotation.
- **Running:** removed the captured upper-body/shoulder/head motion from the refitted run. Replaced raw/clipped foot-separation arm drive with a smooth first-harmonic phase fit. The pelvis now has bounded periodic motion, the torso a steady lean and small rotation, and the neck/head a stable gaze. Leg IK uses captured foot positions as targets beneath that pelvis. This refits leg angles rather than retaining every captured joint rotation. Recalibrated measured stride speeds to 4.85 m/s sheathed and 3.79 m/s drawn. Rebuilt `player.glb`; no source texture resizing was baked into the asset.
- **Cutscenes:** added a story-shot context through Fighter/FighterSlot, including propagation when swapping bosses. Each skinned actor gets a four-second `idle__cinematic` from its own authored idle stance, with a small breath. Story shots suspend combat blade steering, guard correction and iterative off-hand grip, clearing stale guard/avoid targets on entry. Authored action clips and explicit draw/sheathing still play. Ending the scene restores ordinary animation/control. Speech morphs remain independent.
- **Continuous-motion verification:** `tools/motion-stability.mjs` passes 12 scenarios, measuring both hands and the head over full cycles, all four dialogue actors, cinematic guard, actual C01-1/C01-2 staging and exit to gameplay. At a fixed heading and 6 m/s, the running head varies by about 0.56 degrees and 2.4 cm vertically; peak measured hand rotation is about 0.055 rad per 120 Hz step. Dialogue head motion is the roughly 4 mm breath with negligible angular motion; guard hand change is about 0.00018 rad per step. Verified the cinematic action is actually selected and does not remain active after exit.
- **Played and inspected:** keyboard-driven live drawn run, first skill cinematic and sheathed road travel through `tools/body-playtest.mjs` (`shots/body_relaxed_*`). Inspected front/side walk/run contact sheets (`shots/game-review/relaxed_walk.png`, `relaxed_run.png`). `tools/dialogue-review.mjs` rendered actual C01 dialogue and draw staging at four continuous times each; inspected `shots/game-review/relaxed_cutscene.png`. These are headless game-renderer captures, not a human desktop sign-off.
- **Final checks:** actual pnpm production build passes; TypeScript and `git diff --check` pass. All 25 body-control checks pass, including skill cinematics, planted feet and render reversibility; mechanics report ALL PASS. Rig/inverse-bind/weight and run/cast continuity checks pass on 12,988 skinned vertices. All 12 focused wrist cases pass. The sampled sheathed run at 0.30 s has zero severe-stretch diagnostic edges. Available original-source integrity checks pass; the previously missing temporary Masatora source remains explicitly skipped.
- **Limits:** no complete human boss/story/execution playthrough, mouse-driven animation sign-off, phone testing or FPS benchmark. Previously documented minor enemy cloth clipping and Masatora recoil pop are not claimed fixed by this pass.

## Plan step 7 — armed run restored, character gaps (2027-01-01)

- **Agent:** Claude Sonnet 5.6.
- **Armed run:** the drawn-sword `run` is the captured clip from before the commander gait pass, copied into `player.glb` with `tools/restore-run.mjs` from a cached build (`/tmp`, not kept in the repo). `commander-motion.mjs` no longer rewrites it, playback is back to 5.5 m/s, and the left hand holds the hilt while running. Sheathed walk and run are unchanged. A full rebuild keeps the captured motion but has not been run to confirm it matches the copied clip.
- **Gaps:** the dark underlayers rendered as pale rods on the hero's shoulders, arms and shins. They are now unlit dark and thinner (`src/chars/lining.ts`). `tools/fill-holes.mjs` closed small open mesh loops on the hero (5), Jinpachi (5) and Masatora (9); Kagemaru is unchanged because filling made 4 arm/body bridge triangles. Larger openings remain, and the filler is not part of `build_bodies.sh`.

## Plan step 9 — touch controls redesign (2027-01-01)

- **Agent:** Claude Sonnet 5.6.
- **Changed:** floating joystick in the lower left; icon buttons (drawn in-house as inline SVG) in an arc round a large attack button; recharge wedge and seconds on the three abilities; gourd count on heal; boss bar moved below the player bar in portrait.
- **Fixed:** after tapping a menu, the game took pointer lock, and locked pointer events report 0, 0, which broke the joystick in Chromium emulation. Touch and pen presses no longer take pointer lock.
- **Also:** the hero's torso underlayer showed through the back plates; it is thinner and set forward.
- **Checked:** Playwright touch emulation at 844x390, 390x844 and 667x375: all nine buttons reachable, pressable, on screen and not overlapping; joystick drag moves the hero and releases to zero. TypeScript passes.
- **Not run:** a real phone or tablet.
