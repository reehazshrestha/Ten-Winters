#!/usr/bin/env python3
"""Generate the story voice lines offline with Kokoro-82M (Apache 2.0).

Reads docs/dialogue.json, writes public/audio/voice/<id>.ogg (mono, 24 kHz, OGG Vorbis),
loudness-normalised to -18 LUFS, and records every file's model, voice and settings in
public/audio/CREDITS.md.

Setup (once; use Python 3.12):
    python3.12 -m venv .venv-voice && . .venv-voice/bin/activate
    pip install --index-url https://download.pytorch.org/whl/cpu "torch==2.7.1+cpu"
    pip install kokoro soundfile
    # system package: espeak-ng; system binary: ffmpeg
    # torch 2.7.1 is the tested CPU wheel: transformers needs >= 2.6, while newer torch
    # (2.16) dropped torch.jit.script which spacy-curated-transformers imports.

Usage:
    python tools/voice/make_voices.py            # only missing files
    python tools/voice/make_voices.py --force    # redo every file
    python tools/voice/make_voices.py --only c01_01,c01_02
"""
import argparse
import json
import os
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DIALOGUE = os.path.join(ROOT, "docs", "dialogue.json")
OUT_DIR = os.path.join(ROOT, "public", "audio", "voice")
CREDITS = os.path.join(ROOT, "public", "audio", "CREDITS.md")
SAMPLE_RATE = 24000
MODEL = "hexgrad/Kokoro-82M"
MODEL_LICENSE = "Apache 2.0"
MODEL_URL = "https://huggingface.co/hexgrad/Kokoro-82M"

# Speaker -> voice, language code, speed and ffmpeg post-processing (docs/04-VOICE-AND-AUDIO.md).
SPEAKERS = {
    "REN": {"voice": "am_michael", "lang": "a", "speed": 1.0, "filter": None},
    "MASATORA": {
        "voice": "am_fenrir",
        "lang": "a",
        "speed": 0.88,
        # Pitch down ~8% (asetrate below native sample rate), short reverb.
        "filter": "asetrate=24000*0.92,aresample=24000,aecho=0.8:0.55:28:0.22",
    },
    "JINPACHI": {
        "voice": "bm_george",
        "lang": "b",
        "speed": 0.92,
        # Slight low boost.
        "filter": "equalizer=f=160:t=q:w=0.9:g=3",
    },
    "KAGEMARU": {
        "voice": "am_fenrir",
        "lang": "a",
        "speed": 0.98,
        # Low-pass at 5 kHz (mask).
        "filter": "lowpass=f=5000",
    },
    "NARRATOR": {
        "voice": "bm_george",
        "lang": "b",
        "speed": 0.85,
        # More reverb.
        "filter": "aecho=0.8:0.88:70|130:0.35|0.22",
    },
    "HOSHINO": {
        "voice": "bm_george",
        "lang": "b",
        "speed": 0.85,
        "filter": "aecho=0.8:0.88:70|130:0.35|0.22",
    },
}

LOUDNORM = "loudnorm=I=-18:TP=-1.5:LRA=11"


def load_lines():
    with open(DIALOGUE, encoding="utf-8") as f:
        return json.load(f)


def synth(lines, force, only):
    try:
        import numpy as np
        import soundfile as sf
        from kokoro import KPipeline
    except ImportError as e:
        sys.exit(f"Missing Python package ({e}). Run: pip install kokoro soundfile")
    os.makedirs(OUT_DIR, exist_ok=True)
    pipes = {}
    done = []
    for line in lines:
        lid = line["id"]
        speaker = line["speaker"]
        if only and lid not in only:
            continue
        out = os.path.join(OUT_DIR, lid + ".ogg")
        if os.path.exists(out) and not force:
            continue
        cfg = SPEAKERS.get(speaker)
        if not cfg:
            sys.exit(f"Unknown speaker {speaker!r} in {lid}")
        pipe = pipes.get(cfg["lang"])
        if pipe is None:
            pipe = KPipeline(lang_code=cfg["lang"])
            pipes[cfg["lang"]] = pipe
        chunks = [a for _, _, a in pipe(line["text"], voice=cfg["voice"], speed=cfg["speed"])]
        audio = np.concatenate(chunks) if len(chunks) > 1 else chunks[0]
        with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
            wav = tmp.name
        try:
            sf.write(wav, audio, SAMPLE_RATE)
            chain = ([cfg["filter"]] if cfg["filter"] else []) + [LOUDNORM]
            cmd = [
                "ffmpeg", "-y", "-loglevel", "error", "-i", wav,
                "-af", ",".join(chain),
                "-ac", "1", "-ar", str(SAMPLE_RATE), "-c:a", "libvorbis", "-q:a", "5",
                out,
            ]
            subprocess.run(cmd, check=True)
        finally:
            os.unlink(wav)
        done.append(lid)
        print(f"  {lid}: {speaker} ({cfg['voice']}, speed {cfg['speed']})", flush=True)
    return done


def write_credits(lines):
    rows = []
    for line in lines:
        lid = line["id"]
        cfg = SPEAKERS[line["speaker"]]
        # Escape pipes so the filter text does not split the Markdown table cell.
        post = (cfg["filter"] if cfg["filter"] else "none").replace("|", "\\|")
        rows.append(
            f"| {lid} | {line['speaker']} | {cfg['voice']} | {cfg['lang']} | {cfg['speed']} | {post} |"
        )
    head = (
        "# Voice credits\n\n"
        "Story voice lines in `public/audio/voice/<id>.ogg` were generated offline with\n"
        f"[Kokoro-82M]({MODEL_URL}) (model `{MODEL}`, licence {MODEL_LICENSE}; preset voices only, no voice\n"
        "cloning). Generator: `tools/voice/make_voices.py`. Every file is mono 24 kHz OGG Vorbis,\n"
        f"loudness-normalised with ffmpeg `{LOUDNORM}`. No TTS model runs in the browser.\n\n"
        "| File id | Speaker | Kokoro voice | lang_code | speed | ffmpeg filter (before loudnorm) |\n"
        "|---|---|---|---|---|---|\n"
    )
    text = head + "\n".join(rows) + "\n"
    with open(CREDITS, "w", encoding="utf-8") as f:
        f.write(text)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--force", action="store_true", help="regenerate files that already exist")
    ap.add_argument("--only", default="", help="comma-separated ids")
    args = ap.parse_args()
    only = {s.strip() for s in args.only.split(",") if s.strip()}
    lines = load_lines()
    done = synth(lines, args.force, only)
    write_credits(lines)
    print(f"Generated {len(done)} file(s); {len(lines)} ids total in docs/dialogue.json.")
    missing = [l["id"] for l in lines if not os.path.exists(os.path.join(OUT_DIR, l["id"] + ".ogg"))]
    if missing:
        print("Missing: " + ", ".join(missing))
        return 1
    print("All dialogue ids have a voice file.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())