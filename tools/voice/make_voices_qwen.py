#!/usr/bin/env python3
"""Voice the story with Qwen3-TTS VoiceDesign (Apache 2.0), offline on the CPU.

Each speaker is a written description of a voice; each line adds how it is to be acted (the
"direction" in docs/dialogue.json). Every take is transcribed with Whisper and retried if the words
do not match. About a minute a line on a 16-thread laptop, using ~8 GB of memory. Finished lines are remembered, so an
interrupted run carries on where it stopped.

    uv venv --python 3.12 .venv-qwen
    uv pip install --python .venv-qwen/bin/python torch torchaudio --index-url https://download.pytorch.org/whl/cpu
    uv pip install --python .venv-qwen/bin/python qwen-tts soundfile faster-whisper
    .venv-qwen/bin/python tools/voice/make_voices_qwen.py [--only id,id] [--takes 2]
"""
import argparse
import difflib
import hashlib
import json
import os
import re
import subprocess
import tempfile
import time

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT = os.path.join(ROOT, "public", "audio", "voice")
DONE = os.path.join(ROOT, ".venv-qwen", "voiced.json")
MODEL = "Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign"
# Trims both ends and shortens the model's long pauses inside a line to about a quarter second.
FILTER = (
    "silenceremove=start_periods=1:start_threshold=-40dB:start_silence=0.05:"
    "stop_periods=-1:stop_threshold=-40dB:stop_duration=0.3:stop_silence=0.28,"
    "loudnorm=I=-18:TP=-1.5:LRA=11"
)

# speaker -> (the voice, seed). The same words and seed keep a character close to himself.
CAST = {
    "NARRATOR": ("An elderly man with a deep, warm, grainy voice and a calm British accent, a storyteller by a fire.", 11),
    "REN": ("A young man of twenty-two with a clear, slightly husky mid-range voice, guarded and serious.", 22),
    "JINPACHI": ("A heavy man of about fifty with a thick, gravelly, low voice roughened by drink, plain working speech.", 33),
    "KAGEMARU": ("A lean man of about thirty-five with a smooth, breathy, cold tenor voice, precise and quiet.", 44),
    "MASATORA": ("An old general of sixty with a very deep, resonant, powerful bass voice, formal and proud.", 55),
    "HOSHINO": ("A gentle dying nobleman of middle age with a thin, soft, breathy voice.", 66),
}


def words(text):
    return re.sub(r"[^a-z ]", "", text.lower().replace("-", " ")).split()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", default="")
    ap.add_argument("--takes", type=int, default=2)
    args = ap.parse_args()
    only = {i for i in args.only.split(",") if i}

    import numpy as np
    import soundfile as sf
    import torch
    from faster_whisper import WhisperModel
    from qwen_tts import Qwen3TTSModel

    torch.set_num_threads(max(1, (os.cpu_count() or 4) // 2))
    with open(os.path.join(ROOT, "docs", "dialogue.json"), encoding="utf-8") as f:
        lines = json.load(f)
    done = {}
    if os.path.exists(DONE):
        with open(DONE, encoding="utf-8") as f:
            done = json.load(f)

    model = Qwen3TTSModel.from_pretrained(MODEL, device_map="cpu", dtype=torch.float32, low_cpu_mem_usage=True)
    ear = WhisperModel("base.en", device="cpu", compute_type="int8")
    weak = []
    for n, line in enumerate(lines):
        lid, text = line["id"], line["text"]
        voice, seed = CAST[line["speaker"]]
        instruct = f"{voice} Acting: {line['direction']}. Speak in English."
        key = hashlib.sha1(f"{instruct}|{text}".encode()).hexdigest()
        if (only and lid not in only) or (not only and done.get(lid) == key):
            continue
        best = None
        started = time.time()
        for take in range(args.takes):
            torch.manual_seed(seed + take * 1000)
            wavs, rate = model.generate_voice_design(
                text=text, language="English", instruct=instruct, max_new_tokens=400
            )
            raw = tempfile.NamedTemporaryFile(suffix=".wav", delete=False).name
            sf.write(raw, wavs[0], rate)
            # Hand Whisper the samples: its own file reader clashes with this venv's PyAV.
            pcm = subprocess.run(
                ["ffmpeg", "-v", "error", "-i", raw, "-ac", "1", "-ar", "16000", "-f", "f32le", "-"],
                check=True, capture_output=True,
            ).stdout
            heard = " ".join(s.text for s in ear.transcribe(np.frombuffer(pcm, np.float32), language="en")[0])
            score = difflib.SequenceMatcher(None, words(text), words(heard)).ratio()
            if best is None or score > best[0]:
                best = (score, raw, heard.strip())
            if score >= 0.85:
                break
        score, raw, heard = best
        subprocess.run(
            ["ffmpeg", "-v", "error", "-y", "-i", raw, "-af", FILTER, "-ac", "1", "-ar", "24000",
             "-c:a", "libvorbis", "-q:a", "4", os.path.join(OUT, f"{lid}.ogg")],
            check=True,
        )
        done[lid] = key
        with open(DONE, "w", encoding="utf-8") as f:
            json.dump(done, f)
        if score < 0.7:
            weak.append(lid)
        print(f"{n + 1}/{len(lines)} {lid} score={score:.2f} {time.time() - started:.0f}s heard: {heard}", flush=True)
    print("WEAK (listen to these):", ", ".join(weak) or "none")


if __name__ == "__main__":
    main()
