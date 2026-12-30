# Voice credits

All story voice lines in `public/audio/voice/<id>.ogg` are generated offline with
[Qwen3-TTS-12Hz-1.7B-VoiceDesign](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign) (Apache 2.0).
Each voice is designed from a written description; no real person is cloned. Cast descriptions, seeds and
loudness filter: `tools/voice/make_voices_qwen.py`. Acting directions: `docs/dialogue.json`.

# SFX credits

Recorded CC0 1.0 effects in `public/assets/sfx/` (full list, source files and processing in `docs/CREDITS.md`);
built by `tools/sfx/make_sfx.py` (trimmed, mono 44.1 kHz, peak-normalised OGG Vorbis, 479 KB total, budget 3 MB):

- `clang_0..4.ogg`, `deathblow_0..1.ogg`: StarNinjas, "20 Sword Sound Effects (Attacks and Clashes)", https://opengameart.org/content/20-sword-sound-effects-attacks-and-clashes (CC0 1.0).
- `blockThud_0..3.ogg`, `hitFlesh_0..3.ogg`, `guardBreak_0..1.ogg`: Kenney, "Impact Sounds", https://kenney.nl (CC0 1.0; mirror github.com/Boyquotes/kenney-impact-sounds-for-godot, LICENSE CC0 1.0).
- `whoosh_0..3.ogg`, `whooshHeavy_0..2.ogg`: artisticdude, "Swishes Sound Pack", https://opengameart.org/content/swishes-sound-pack (CC0 1.0).
- `snow_0..5.ogg`, `land_0..5.ogg`: Corsica_S, "42 Snow and Gravel Footsteps", https://opengameart.org/content/42-snow-and-gravel-footsteps (CC0 1.0 per page/readme).
- `draw_0..1.ogg`, `sheathe_0..1.ogg`: Vehicle, "Fantasy Weapons and Apparel SFX Library", https://opengameart.org/content/fantasy-weapons-and-apparel-sfx-library (CC0 1.0 per page/readme).

Later replacements (whooshes, clashes, flesh hits, gate) are CC0 recordings from freesound.org; ids in `docs/CREDITS.md`.
