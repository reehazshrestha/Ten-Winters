## Player character
Characters (`public/assets/chars/player.glb`, `boss_jinpachi.glb`, `boss_kagemaru.glb`, `boss_masatora.glb`) and gate (`public/assets/gate.glb`): AI-generated with Tripo, supplied by the project owner on 2026-12-31 as `samurai.glb`, `first.glb`, `second.glb`, `finalboss.glb`, `gate.glb`. The final boss now uses a later T-pose download (`tripo_pbr_model_f6de2a19-..._meshopt.glb`, its sword removed) in place of `finalboss.glb`, taken from its Tripo-rigged export (`newsamuraiwithrig.glb`, skeleton and skin weights kept, `tools/blender/from_rig.py`). Decimated, textures reduced, rigged in Blender and animated with this game's clips (`tools/blender/`, `tools/retarget_hero.mjs`); the first boss's spear removed; the gate split into frame and doors. The usage rights depend on the owner's Tripo plan and have **not been checked**: confirm them before publishing, and disclose AI assistance where a store requires it.

The hero is now built from the owner's Mixamo-rigged Tripo export `newplayer.glb` (in place of `samurai.glb`), and both swords (`public/assets/katana_player.glb`, `katana_boss.glb`) from the owner's `pairofkatana.glb`, AI-generated with Tripo (`tools/blender/from_rig.py`, `katana.py`). Same licence caveat.

Motion: Mixamo clips and hand-authored keyframes (the unarmed walk and stance). `assets_src/general-clips.glb` (the earlier boss file) is kept only as the source of the combat clips.

## Recorded SFX (`public/assets/sfx/`), all CC0 1.0
Generated from the extracted CC0 downloads by `tools/sfx/make_sfx.py`: each output is trimmed, mono 44.1 kHz, peak-normalised and written as OGG Vorbis (quality 3); total folder 479 KB for 62 files, under the 3 MB budget. Licences were checked on each source's own page and in the downloaded readme/LICENSE.

- `clang_0..4.ogg` — StarNinjas, "20 Sword Sound Effects (Attacks and Clashes)", https://opengameart.org/content/20-sword-sound-effects-attacks-and-clashes (CC0 1.0, page-declared and readme). Source files `x_clash/sword_clash.1..5.ogg`.
- `blockThud_0..3.ogg`, `hitFlesh_0..3.ogg`, `guardBreak_0..1.ogg` — Kenney, "Impact Sounds", https://kenney.nl (CC0 1.0; taken from github.com/Boyquotes/kenney-impact-sounds-for-godot, LICENSE file CC0 1.0). `blockThud` from `impact_plate_heavy_000..003.ogg`; `hitFlesh` from `impact_punch_heavy_000..003.ogg`; `guardBreak` layered from `impact_plate_heavy_004.ogg` plus `impact_wood_heavy_000/001.ogg` (offset ~10–12 ms).
- `whoosh_0..3.ogg`, `whooshHeavy_0..2.ogg` — artisticdude, "Swishes Sound Pack", https://opengameart.org/content/swishes-sound-pack (CC0 1.0, page-declared). Light from `swish-1,4,9,10.wav`; heavy from `swish-3,7,8.wav`.
- `snow_0..5.ogg`, `land_0..5.ogg` — Corsica_S, "42 Snow and Gravel Footsteps", https://opengameart.org/content/42-snow-and-gravel-footsteps (CC0 1.0 per page and readme; extracted from freesound recordings 28661/28662 with permission, published by Iwan Gabovitch). `snow` from `gravel_01,03,05,06,07,08.flac`; `land` from `gravel_and_ice_01..06.flac`.
- `draw_0..1.ogg`, `sheathe_0..1.ogg` — Vehicle, "Fantasy Weapons and Apparel SFX Library", https://opengameart.org/content/fantasy-weapons-and-apparel-sfx-library (CC0 1.0 per page and readme). `draw` from `seax-unsheathe-01/03.wav`; `sheathe` from `seax-sheathe-01/02.wav`.
- `deathblow_0..1.ogg` — StarNinjas, "20 Sword Sound Effects (Attacks and Clashes)" (CC0 1.0, same page as above). `sword.9/10.ogg`, trimmed to 0.95 s.

Older synthesized/legacy files still present in `public/assets/sfx/` but no longer loaded by `src/audio/samples.ts`:
- `impact_*.ogg`: Kenney "Impact Sounds" (kenney.nl), taken from the mirror github.com/Boyquotes/kenney-impact-sounds-for-godot.
- `clash.ogg` (Vehicle), `swing_0.ogg` (StarNinjas), `swing_1.ogg`, `swing_2.ogg` (artisticdude), `slice.ogg` (Kenney RPG Audio): taken from github.com/RonildoBraga/lauder at commit 8cd84a4, whose `sounds/library.json` records each source and licence. Converted to Ogg Vorbis.
- `footstep_snow_*.ogg`: Kenney "Impact Sounds", CC0 1.0 (same mirror as above).

`public/audio/CREDITS.md` repeats the SFX credits next to the voice credits, since both ship under `public/`.

## Replacement recordings (all CC0 1.0, found through openverse.org, from freesound.org)
Trimmed, mono, level-matched to the files they replace. Freesound ids:
- `whoosh_0..3`, `whooshHeavy_0`: 60004, 60024, 507466, 475132, 471097.
- `clang_0..3`: 334169, 326797, 326867, 326789.
- `hitFlesh_0..3`: 547042, 547036, 411122, 547041.
- `gate_open` (new): 683434.

- Walk and run motion: keyframed by eye after the owner-supplied reference videos `walk.mp4` and `run.mp4`. Source and licence of those videos unknown.
