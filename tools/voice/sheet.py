#!/usr/bin/env python3
"""Writes docs/VOICE-SCRIPT.md (what to paste into a voice generator) from docs/dialogue.json."""
import json
import os

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
CAST = {
    "NARRATOR": ("Bill", "old man telling something he regrets; slow"),
    "REN": ("Liam", "young man, 22; holding anger down"),
    "JINPACHI": ("Harry", "heavy, rough gatekeeper who drinks"),
    "KAGEMARU": ("Callum", "cold, dry masked captain"),
    "MASATORA": ("George", "old general; iron, then breaking"),
    "HOSHINO": ("Daniel", "dying lord, heard reading his own letter; weak"),
}

with open(os.path.join(ROOT, "docs", "dialogue.json"), encoding="utf-8") as f:
    lines = json.load(f)

out = [
    "# Voice script",
    "",
    "The shipped voices are made locally with `tools/voice/make_voices_qwen.py`. This sheet is only for redoing",
    "a line by hand elsewhere.",
    "",
    "Krea, ElevenLabs, model **v4**. One generation per line. Paste the whole cell, tag included.",
    "Save each download as `assets_src/voice_in/<id>.mp3` (or .wav), then run `sh tools/voice/import.sh`.",
    "",
]
for speaker, (voice, about) in CAST.items():
    mine = [x for x in lines if x["speaker"] == speaker]
    out += [f"## {speaker}: voice **{voice}** ({about})", "", "| id | paste this |", "|---|---|"]
    out += [f"| `{x['id']}` | [{x.get('direction') or about}] {x['text']} |" for x in mine]
    out.append("")
missing = {x["speaker"] for x in lines} - set(CAST)
assert not missing, missing

with open(os.path.join(ROOT, "docs", "VOICE-SCRIPT.md"), "w", encoding="utf-8") as f:
    f.write("\n".join(out))
print(len(lines), "lines")
