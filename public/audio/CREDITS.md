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
