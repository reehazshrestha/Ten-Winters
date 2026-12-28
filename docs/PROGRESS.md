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
