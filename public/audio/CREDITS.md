# Voice credits

Story voice lines in `public/audio/voice/<id>.ogg` were generated offline with
[Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) (model `hexgrad/Kokoro-82M`, licence Apache 2.0; preset voices only, no voice
cloning). Generator: `tools/voice/make_voices.py`. Every file is mono 24 kHz OGG Vorbis,
loudness-normalised with ffmpeg `loudnorm=I=-18:TP=-1.5:LRA=11`. No TTS model runs in the browser.

| File id | Speaker | Kokoro voice | lang_code | speed | ffmpeg filter (before loudnorm) |
|---|---|---|---|---|---|
| c00_01 | NARRATOR | bm_george | b | 0.85 | aecho=0.8:0.88:70\|130:0.35\|0.22 |
| c00_02 | NARRATOR | bm_george | b | 0.85 | aecho=0.8:0.88:70\|130:0.35\|0.22 |
| c00_03 | REN | am_michael | a | 1.0 | none |
| c01_01 | JINPACHI | bm_george | b | 0.92 | equalizer=f=160:t=q:w=0.9:g=3 |
| c01_02 | REN | am_michael | a | 1.0 | none |
| c01_03 | JINPACHI | bm_george | b | 0.92 | equalizer=f=160:t=q:w=0.9:g=3 |
| c01_04 | JINPACHI | bm_george | b | 0.92 | equalizer=f=160:t=q:w=0.9:g=3 |
| c01_05 | JINPACHI | bm_george | b | 0.92 | equalizer=f=160:t=q:w=0.9:g=3 |
| c02_01 | JINPACHI | bm_george | b | 0.92 | equalizer=f=160:t=q:w=0.9:g=3 |
| c02_02 | REN | am_michael | a | 1.0 | none |
| c02_03 | JINPACHI | bm_george | b | 0.92 | equalizer=f=160:t=q:w=0.9:g=3 |
| c03_01 | KAGEMARU | am_fenrir | a | 0.98 | lowpass=f=5000 |
| c03_02 | REN | am_michael | a | 1.0 | none |
| c03_03 | KAGEMARU | am_fenrir | a | 0.98 | lowpass=f=5000 |
| c03_04 | KAGEMARU | am_fenrir | a | 0.98 | lowpass=f=5000 |
| c03_05 | REN | am_michael | a | 1.0 | none |
| c04_01 | KAGEMARU | am_fenrir | a | 0.98 | lowpass=f=5000 |
| c04_02 | HOSHINO | bm_george | b | 0.85 | aecho=0.8:0.88:70\|130:0.35\|0.22 |
| c04_03 | REN | am_michael | a | 1.0 | none |
| c04_04 | KAGEMARU | am_fenrir | a | 0.98 | lowpass=f=5000 |
| c05_01 | MASATORA | am_fenrir | a | 0.88 | asetrate=24000*0.92,aresample=24000,aecho=0.8:0.55:28:0.22 |
| c05_02 | REN | am_michael | a | 1.0 | none |
| c05_03 | MASATORA | am_fenrir | a | 0.88 | asetrate=24000*0.92,aresample=24000,aecho=0.8:0.55:28:0.22 |
| c05_04 | REN | am_michael | a | 1.0 | none |
| c05_05 | MASATORA | am_fenrir | a | 0.88 | asetrate=24000*0.92,aresample=24000,aecho=0.8:0.55:28:0.22 |
| c06_01 | MASATORA | am_fenrir | a | 0.88 | asetrate=24000*0.92,aresample=24000,aecho=0.8:0.55:28:0.22 |
| c06_02 | MASATORA | am_fenrir | a | 0.88 | asetrate=24000*0.92,aresample=24000,aecho=0.8:0.55:28:0.22 |
| c07_01 | MASATORA | am_fenrir | a | 0.88 | asetrate=24000*0.92,aresample=24000,aecho=0.8:0.55:28:0.22 |
| c07_02 | REN | am_michael | a | 1.0 | none |
| c08a_01 | MASATORA | am_fenrir | a | 0.88 | asetrate=24000*0.92,aresample=24000,aecho=0.8:0.55:28:0.22 |
| c08a_02 | REN | am_michael | a | 1.0 | none |
| c08b_01 | MASATORA | am_fenrir | a | 0.88 | asetrate=24000*0.92,aresample=24000,aecho=0.8:0.55:28:0.22 |
| c08b_02 | REN | am_michael | a | 1.0 | none |
| b_ren_hurt | REN | am_michael | a | 1.0 | none |
| b_ren_revive | REN | am_michael | a | 1.0 | none |
| b_jin_start | JINPACHI | bm_george | b | 0.92 | equalizer=f=160:t=q:w=0.9:g=3 |
| b_jin_hit | JINPACHI | bm_george | b | 0.92 | equalizer=f=160:t=q:w=0.9:g=3 |
| b_jin_win | JINPACHI | bm_george | b | 0.92 | equalizer=f=160:t=q:w=0.9:g=3 |
| b_kag_start | KAGEMARU | am_fenrir | a | 0.98 | lowpass=f=5000 |
| b_kag_vanish | KAGEMARU | am_fenrir | a | 0.98 | lowpass=f=5000 |
| b_kag_win | KAGEMARU | am_fenrir | a | 0.98 | lowpass=f=5000 |
| b_mas_start | MASATORA | am_fenrir | a | 0.88 | asetrate=24000*0.92,aresample=24000,aecho=0.8:0.55:28:0.22 |
| b_mas_peril | MASATORA | am_fenrir | a | 0.88 | asetrate=24000*0.92,aresample=24000,aecho=0.8:0.55:28:0.22 |
| b_mas_win | MASATORA | am_fenrir | a | 0.88 | asetrate=24000*0.92,aresample=24000,aecho=0.8:0.55:28:0.22 |

# SFX credits

Recorded CC0 1.0 effects in `public/assets/sfx/` (full list, source files and processing in `docs/CREDITS.md`);
built by `tools/sfx/make_sfx.py` (trimmed, mono 44.1 kHz, peak-normalised OGG Vorbis, 479 KB total, budget 3 MB):

- `clang_0..4.ogg`, `deathblow_0..1.ogg`: StarNinjas, "20 Sword Sound Effects (Attacks and Clashes)", https://opengameart.org/content/20-sword-sound-effects-attacks-and-clashes (CC0 1.0).
- `blockThud_0..3.ogg`, `hitFlesh_0..3.ogg`, `guardBreak_0..1.ogg`: Kenney, "Impact Sounds", https://kenney.nl (CC0 1.0; mirror github.com/Boyquotes/kenney-impact-sounds-for-godot, LICENSE CC0 1.0).
- `whoosh_0..3.ogg`, `whooshHeavy_0..2.ogg`: artisticdude, "Swishes Sound Pack", https://opengameart.org/content/swishes-sound-pack (CC0 1.0).
- `snow_0..5.ogg`, `land_0..5.ogg`: Corsica_S, "42 Snow and Gravel Footsteps", https://opengameart.org/content/42-snow-and-gravel-footsteps (CC0 1.0 per page/readme).
- `draw_0..1.ogg`, `sheathe_0..1.ogg`: Vehicle, "Fantasy Weapons and Apparel SFX Library", https://opengameart.org/content/fantasy-weapons-and-apparel-sfx-library (CC0 1.0 per page/readme).

## Acted takes (Chatterbox)

Voice files were regenerated with [Chatterbox](https://github.com/resemble-ai/chatterbox) (Resemble AI, MIT licence; output carries its inaudible Perth watermark). Reference timbres are the Kokoro preset voices above. Settings: `tools/voice/make_voices_emotion.py`.
