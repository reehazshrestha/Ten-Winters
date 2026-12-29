# Ten Winters 十冬

A samurai named Ren comes back to the castle gate that stayed shut ten winters ago. A story and sword duel in the browser, by [reehazshrestha](https://github.com/reehazshrestha).

- **Story Mode:** three bosses, one gate.
- **Duel Mode:** a single fight against the general.
- Deflect, break posture and take the opening blow; a clean dodge through a live blade is a perfect dodge.

Desktop Chrome or Edge with keyboard and mouse; phones and tablets with on-screen touch controls.

## Screenshots

| | |
|---|---|
| ![Title screen](docs/screenshots/title.jpg) | ![Duel](docs/screenshots/duel.jpg) |
| ![Opening cutscene](docs/screenshots/cutscene.jpg) | ![Story dialogue](docs/screenshots/story.jpg) |
| ![Sunset fight](docs/screenshots/dusk.jpg) | ![Key mapping](docs/screenshots/controls.jpg) |

## Run

```bash
npm install
npm run dev
```

`npm run build` writes the static site to `dist/`; `npm run preview` serves it on port 5410.

## Controls

Defaults below. Keys and mouse buttons can be changed in **Settings → Controls**; the on-screen hints follow your mapping.

| Key | Action |
|---|---|
| LMB / J | strike, hold for a charged cut |
| RMB / K | guard, tap on impact to deflect |
| F | parry |
| Shift | step, sprint |
| Space | jump |
| WASD, mouse, Q | move, look, lock on |
| R | gourd |
| 1, 2, 3 | abilities |
| O | settings |
| M | mute |

On a phone or tablet the touch overlay appears in the fight: left stick moves, drag the open screen to look, the right buttons strike (hold for a charged cut), guard (tap on impact to deflect), dodge and jump, with a small row for heal, lock-on and abilities. Tap the screen to confirm prompts. Use `?touch=1` to force the touch overlay on a desktop, or `?touch=0` to turn it off.

## Credits and licence

- **Code:** MIT, see `LICENSE`.
- **Hero model:** Grab3D's "Samurai" (CC0 1.0, AI-assisted; licence in `assets_src/samurai-grab3d-LICENSE.txt`), simplified and driven by the game's animation clips.
- **Boss model and animation clips, and the hero's sword, dodge and death motion capture:** Mixamo (Adobe), used under Mixamo's royalty-free terms; see `assets/source/LICENSES.md`.
- **Story voices:** generated offline with Kokoro-82M (Apache 2.0, preset voices); full voice list in `public/audio/CREDITS.md`.
- **Recorded sound effects:** CC0 1.0 recordings by StarNinjas, Kenney, artisticdude, Corsica_S and Vehicle; sources and processing in `docs/CREDITS.md` and `public/audio/CREDITS.md`.
- **Music and combat synth:** synthesised in the browser in `src/audio/`. The optional licensed "Sirens" track is not included; put a licensed file in `public/assets/music/` to use it (see that folder's README).
- Full asset credits: `docs/CREDITS.md`, `assets/source/LICENSES.md`. Plans and progress: `docs/05-PLAN.md`, `docs/PROGRESS.md`.
