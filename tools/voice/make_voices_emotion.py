#!/usr/bin/env python3
"""Regenerate the story voice lines with emotion, using Chatterbox (MIT), offline on CPU.

Each speaker's timbre comes from a short reference clip synthesised with a Kokoro preset voice
(no real person is cloned). Chatterbox then acts each line with a per-line emotion setting. Every
take is transcribed with Whisper and retried if the words do not match, because Chatterbox can
ramble or drop words, especially on short lines.

Chatterbox embeds an inaudible watermark (Resemble Perth) in its output.

Usage (two venvs, because Kokoro and Chatterbox pin different packages):
    .venv-voice/bin/python tools/voice/make_voices_emotion.py --refs
    .venv-chatter/bin/python tools/voice/make_voices_emotion.py [--only id,id]

Chatterbox venv: torch/torchaudio 2.6.0 (CPU), chatterbox-tts, faster-whisper, setuptools<81.
"""
import argparse
import difflib
import json
import os
import re
import subprocess
import tempfile

from make_voices import CREDITS, DIALOGUE, LOUDNORM, OUT_DIR, ROOT, SPEAKERS

REFS = os.path.join(ROOT, ".venv-chatter", "refs")
REF_TEXT = (
    "I have walked this road for many winters. The snow does not forget, and neither do I. "
    "Listen to me now, because I will only say this once."
)

# id -> (exaggeration 0.25..1.2: how strongly acted, cfg_weight 0.2..0.7: lower is slower and heavier)
DEFAULT = (0.6, 0.45)
EMOTION = {
    "c00_01": (0.5, 0.3), "c00_02": (0.55, 0.3), "c00_03": (0.65, 0.3), "c00_04": (0.7, 0.3),
    "c02_04": (0.7, 0.3), "c02_05": (0.55, 0.3), "c04_05": (0.75, 0.3),
    "c01_01": (0.5, 0.35), "c01_02": (0.65, 0.4), "c01_03": (0.75, 0.25),
    "c01_04": (0.9, 0.3), "c01_05": (1.1, 0.35),
    "c02_01": (0.75, 0.3), "c02_02": (0.85, 0.3), "c02_03": (0.6, 0.25),
    "c04_01": (0.6, 0.3), "c04_02": (0.55, 0.3), "c04_03": (0.85, 0.25), "c04_04": (0.7, 0.3),
    "c05_01": (0.55, 0.35), "c05_02": (0.85, 0.45), "c05_03": (0.95, 0.35),
    "c05_04": (0.85, 0.45), "c05_05": (1.15, 0.35),
    "c06_01": (1.2, 0.35), "c06_02": (1.2, 0.35),
    "c07_01": (0.6, 0.25), "c07_02": (0.6, 0.3),
    "c08a_01": (0.55, 0.25), "c08a_02": (0.7, 0.35), "c08b_01": (0.5, 0.3), "c08b_02": (0.75, 0.25),
    "b_ren_hurt": (0.9, 0.45), "b_ren_revive": (1.0, 0.4), "b_ren_surge": (1.2, 0.45),
    "b_jin_start": (1.1, 0.45), "b_jin_hit": (0.85, 0.45), "b_jin_win": (0.6, 0.3),
    "b_kag_start": (0.45, 0.35), "b_kag_vanish": (0.4, 0.3), "b_kag_win": (0.5, 0.35),
    "b_mas_start": (1.1, 0.4), "b_mas_peril": (1.2, 0.45), "b_mas_win": (0.5, 0.25),
}


def make_refs():
    import numpy as np
    import soundfile as sf
    from kokoro import KPipeline

    os.makedirs(REFS, exist_ok=True)
    pipes = {}
    for name, cfg in SPEAKERS.items():
        pipe = pipes.setdefault(cfg["lang"], KPipeline(lang_code=cfg["lang"]))
        audio = np.concatenate([a for _, _, a in pipe(REF_TEXT, voice=cfg["voice"], speed=cfg["speed"])])
        sf.write(os.path.join(REFS, name + ".wav"), audio, 24000)
        print("ref", name)


def words(text):
    return re.sub(r"[^a-z ]", "", text.lower().replace("-", " ")).split()


def generate(only, takes):
    import torch
    import torchaudio
    from chatterbox.tts import ChatterboxTTS
    from faster_whisper import WhisperModel

    model = ChatterboxTTS.from_pretrained(device="cpu")
    ear = WhisperModel("base.en", device="cpu", compute_type="int8")
    with open(DIALOGUE, encoding="utf-8") as f:
        lines = json.load(f)
    report = []
    for line in lines:
        lid = line["id"]
        if only and lid not in only:
            continue
        cfg = SPEAKERS[line["speaker"]]
        exg, weight = EMOTION.get(lid, DEFAULT)
        best = None
        for take in range(takes):
            torch.manual_seed(1000 + take)
            wav = model.generate(
                line["text"],
                audio_prompt_path=os.path.join(REFS, line["speaker"] + ".wav"),
                exaggeration=exg,
                cfg_weight=weight,
            )
            with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
                path = tmp.name
            torchaudio.save(path, wav, model.sr)
            # Pass samples, not the file: faster-whisper's decoder breaks with newer PyAV.
            mono16 = torchaudio.functional.resample(wav, model.sr, 16000)[0].numpy()
            heard = " ".join(s.text for s in ear.transcribe(mono16, language="en")[0])
            score = difflib.SequenceMatcher(None, words(line["text"]), words(heard)).ratio()
            # A take much longer than the words need has noise or babble in it.
            seconds = wav.shape[-1] / model.sr
            if seconds > 2.5 + len(words(line["text"])) * 0.75:
                score -= 0.3
            if best is None or score > best[0]:
                if best:
                    os.unlink(best[1])
                best = (score, path, heard.strip(), seconds)
            else:
                os.unlink(path)
            if best[0] >= 0.85:
                break
        score, path, heard, seconds = best
        chain = ([cfg["filter"]] if cfg["filter"] else []) + [
            "silenceremove=start_periods=1:start_threshold=-45dB",
            LOUDNORM,
        ]
        subprocess.run(
            ["ffmpeg", "-y", "-loglevel", "error", "-i", path, "-af", ",".join(chain),
             "-ac", "1", "-ar", "24000", "-c:a", "libvorbis", "-q:a", "5",
             os.path.join(OUT_DIR, lid + ".ogg")],
            check=True,
        )
        os.unlink(path)
        report.append((lid, score, seconds, heard))
        print(f"{lid} score={score:.2f} {seconds:.1f}s heard: {heard}", flush=True)
    weak = [r[0] for r in report if r[1] < 0.7]
    print("WEAK (words may be wrong, listen to these):", ", ".join(weak) or "none")
    with open(CREDITS, encoding="utf-8") as f:
        credits = f.read()
    mark = "\n## Acted takes (Chatterbox)\n"
    credits = credits.split(mark)[0]
    credits += mark + (
        "\nVoice files were regenerated with [Chatterbox](https://github.com/resemble-ai/chatterbox) "
        "(Resemble AI, MIT licence; output carries its inaudible Perth watermark). Reference timbres are "
        "the Kokoro preset voices above. Settings: `tools/voice/make_voices_emotion.py`.\n"
    )
    with open(CREDITS, "w", encoding="utf-8") as f:
        f.write(credits)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--refs", action="store_true")
    ap.add_argument("--only", default="")
    ap.add_argument("--takes", type=int, default=3)
    args = ap.parse_args()
    if args.refs:
        make_refs()
    else:
        generate({s for s in args.only.split(",") if s}, args.takes)
