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
