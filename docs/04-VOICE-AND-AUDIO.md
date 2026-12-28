# Voice, SFX and music

## Voice
Generate offline, ship audio files. Never run a TTS model in the browser.

Recommended: **Kokoro-82M** (Apache 2.0 weights). <https://huggingface.co/hexgrad/Kokoro-82M> (voice list in `VOICES.md`).

| Speaker | Voice | lang_code | speed | ffmpeg afterwards |
|---|---|---|---|---|
| REN | `am_michael` | a | 1.0 | none |
| MASATORA | `am_fenrir` | a | 0.88 | pitch down ~8%, short reverb |
| JINPACHI | `bm_george` | b | 0.92 | slight low boost |
| KAGEMARU | `am_fenrir` | a | 0.98 | low-pass 5 kHz (mask) |
| NARRATOR, HOSHINO | `bm_george` | b | 0.85 | more reverb |

```bash
python -m venv .venv-voice && . .venv-voice/bin/activate
pip install kokoro soundfile    # also needs the system package espeak-ng
```
```python
from kokoro import KPipeline
import soundfile as sf, numpy as np
audio = np.concatenate([a for _, _, a in KPipeline(lang_code="a")("Read it to me.", voice="am_fenrir", speed=0.88)])
sf.write("c07_01.wav", audio, 24000)
```
Script to write: `tools/voice/make_voices.py`, reading `docs/dialogue.json`, writing `public/audio/voice/<id>.ogg`, loudness-normalised (`loudnorm=I=-18`).

Limits: Kokoro has no emotion control, so shouted lines will sound flat. For the shouts (`c01_05`, `c06_*`, `b_mas_*`) compare with **Chatterbox** (MIT, has an exaggeration setting, no longer maintained). Keep the synthesized grunts in `audio/voice.ts` for exertion. Record the model, voice and settings for every file in `public/audio/CREDITS.md`. Use preset voices; do not clone a real person's voice.

Playback: new `voice` bus in `audio/mix.ts`, duck music and ambience by about 8 dB while a line plays, subtitle from the same data, volume slider.

## SFX
Today everything is synthesized. Layer recorded samples over the synth for the sounds heard most, keep synth as the fallback.

| Sound (`Audio.ts` method) | Variations needed |
|---|---|
| `clang` (deflect) | 5 |
| `blockThud` | 4 |
| `whoosh` | 4 light, 3 heavy |
| `hitFlesh` | 4 |
| `footstep`, `land` (snow on tile) | 6 |
| draw / sheathe (new) | 2 |
| `deathblow`, `guardBreak` | 2 each |

Sources to check, CC0 only, licence verified on each file's own page: <https://opengameart.org/content/20-sword-sound-effects-attacks-and-clashes>, other sword packs on OpenGameArt, Freesound with the CC0 filter. Trim, normalise, mono, OGG. Randomise pitch ±5% and never repeat the same sample twice running. Keep the total under 3 MB.

## Music
Keep the adaptive score in `audio/music.ts` (it follows fight intensity). Add: one quiet theme variation for cutscenes, a distinct drum pattern per boss, silence before each deathblow. Replace with recordings only if a CC0 track with a verified licence is found.
