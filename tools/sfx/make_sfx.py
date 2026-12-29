#!/usr/bin/env python3
"""Build public/assets/sfx/*.ogg from the CC0 source packs recorded in docs/CREDITS.md.

Every output is trimmed to its active part, peak-normalised, mono 44.1 kHz OGG Vorbis.
The source folders are not committed; pass --src with the extracted downloads (or set SFX_SRC).

    python3 tools/sfx/make_sfx.py --src sfxsrc   # or set SFX_SRC
"""
import argparse
import array
import os
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

SR = 44100
ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "public/assets/sfx"
BUDGET = 3 * 1024 * 1024  # all of public/assets/sfx must stay under 3 MB

K = "kenney/"
SW = "x_swish/swishes/"
SNOW = "x_snow/Corsica_S-Walking_in_Snow/Corsica_S-Walking_on_snow_covered_"
AP = "x_apparel/sfx/"
SD = "x_sword/sword - StarNinjas/"

# stem -> (layers [(source, gain, delay_s)], max_seconds, peak_dbfs)
# Layers are summed from the start (with an optional delay) before trimming.
def build_specs():
    specs = {}
    for i in range(5):
        specs[f"clang_{i}"] = ([(f"x_clash/sword_clash.{i + 1}.ogg", 1.0, 0.0)], 1.25, -3.0)
    for i in range(4):
        specs[f"blockThud_{i}"] = ([(f"{K}impact_plate_heavy_00{i}.ogg", 1.0, 0.0)], 0.75, -3.0)
    for i, n in enumerate([1, 4, 9, 10]):
        specs[f"whoosh_{i}"] = ([(f"{SW}swish-{n}.wav", 1.0, 0.0)], 0.55, -5.0)
    for i, n in enumerate([3, 7, 8]):
        specs[f"whooshHeavy_{i}"] = ([(f"{SW}swish-{n}.wav", 1.0, 0.0)], 0.55, -4.0)
    for i in range(4):
        specs[f"hitFlesh_{i}"] = ([(f"{K}impact_punch_heavy_00{i}.ogg", 1.0, 0.0)], 0.8, -3.0)
    for i, n in enumerate([1, 3, 5, 6, 7, 8]):
        specs[f"snow_{i}"] = ([(f"{SNOW}gravel_{n:02d}.flac", 1.0, 0.0)], 0.6, -6.0)
    for i in range(6):
        specs[f"land_{i}"] = ([(f"{SNOW}gravel_and_ice_{i + 1:02d}.flac", 1.0, 0.0)], 0.7, -3.0)
    specs["draw_0"] = ([(f"{AP}seax-unsheathe-01.wav", 1.0, 0.0)], 0.8, -4.0)
    specs["draw_1"] = ([(f"{AP}seax-unsheathe-03.wav", 1.0, 0.0)], 0.8, -4.0)
    specs["sheathe_0"] = ([(f"{AP}seax-sheathe-01.wav", 1.0, 0.0)], 0.8, -4.0)
    specs["sheathe_1"] = ([(f"{AP}seax-sheathe-02.wav", 1.0, 0.0)], 0.8, -4.0)
    specs["deathblow_0"] = ([(f"{SD}sword.9.ogg", 1.0, 0.0)], 0.95, -2.0)
    specs["deathblow_1"] = ([(f"{SD}sword.10.ogg", 1.0, 0.0)], 0.95, -2.0)
    specs["guardBreak_0"] = ([(f"{K}impact_plate_heavy_004.ogg", 1.0, 0.0), (f"{K}impact_wood_heavy_000.ogg", 0.9, 0.012)], 0.9, -3.0)
    specs["guardBreak_1"] = ([(f"{K}impact_plate_heavy_004.ogg", 0.9, 0.0), (f"{K}impact_wood_heavy_001.ogg", 1.0, 0.01)], 0.9, -3.0)
    return specs


def decode(path):
    """Decode any source to mono float32 44.1 kHz via ffmpeg."""
    cmd = ["ffmpeg", "-v", "error", "-i", str(path), "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"]
    raw = subprocess.run(cmd, check=True, stdout=subprocess.PIPE).stdout
    a = array.array("f")
    a.frombytes(raw)
    if sys.byteorder != "little":
        a.byteswap()
    return a


def trim_mix(layers, max_s):
    """Sum layers (source, gain, delay), trim silence, fade edges, peak-normalise."""
    n = 0
    for src, gain, delay in layers:
        d = decode(src)
        n = max(n, len(d) + int(delay * SR))
    mix = array.array("f", [0.0]) * n
    for src, gain, delay in layers:
        d = decode(src)
        off = int(delay * SR)
        for i, v in enumerate(d):
            mix[off + i] += v * gain
    peak = max((abs(v) for v in mix), default=0.0)
    if peak <= 0:
        raise ValueError("silent source")
    thresh = max(peak * 10 ** (-50 / 20), 1e-4)
    first = next((i for i, v in enumerate(mix) if abs(v) > thresh), 0)
    last = next((i for i in range(n - 1, -1, -1) if abs(mix[i]) > thresh), n - 1)
    pre = int(0.005 * SR)
    post = int(0.03 * SR)
    first = max(0, first - pre)
    last = min(n - 1, last + post)
    max_n = int(max_s * SR)
    if last - first + 1 > max_n:
        last = first + max_n - 1
    seg = mix[first:last + 1]
    # 2 ms fade in, 12 ms fade out so the OGG never clicks.
    fi = min(len(seg) // 4, int(0.002 * SR))
    fo = min(len(seg) // 4, int(0.012 * SR))
    for i in range(fi):
        seg[i] *= i / fi
    for i in range(fo):
        seg[len(seg) - 1 - i] *= i / fo
    return seg


def encode(seg, peak_db, out_path, tmpdir):
    peak = max((abs(v) for v in seg), default=0.0) or 1.0
    target = 10 ** (peak_db / 20)
    scale = target / peak
    pcm = array.array("h", (int(max(-1.0, min(1.0, v * scale)) * 32767) for v in seg))
    if sys.byteorder != "little":
        pcm.byteswap()
    wav = Path(tmpdir) / (out_path.stem + ".wav")
    with wave.open(str(wav), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-i", str(wav), "-ac", "1", "-ar", str(SR), "-c:a", "libvorbis", "-q:a", "3", str(out_path)],
        check=True,
    )


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", default=os.environ.get("SFX_SRC", "sfxsrc"), help="extracted CC0 source packs")
    args = ap.parse_args()
    src = Path(args.src)
    specs = build_specs()
    missing = sorted({s for layers, _, _ in specs.values() for s, _, _ in layers if not (src / s).is_file()})
    if missing:
        print("missing sources:", *missing, sep="\n  ")
        return 1
    OUT.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        for stem, (layers, max_s, peak_db) in specs.items():
            abs_layers = [(src / s, g, d) for s, g, d in layers]
            seg = trim_mix(abs_layers, max_s)
            out_path = OUT / f"{stem}.ogg"
            encode(seg, peak_db, out_path, tmp)
            print(f"{stem:14s} {len(seg) / SR:5.2f}s  {out_path.stat().st_size / 1024:5.1f} KB")
    total = sum(p.stat().st_size for p in OUT.glob("*.ogg"))
    print(f"total sfx: {total / 1024:.0f} KB ({len(list(OUT.glob('*.ogg')))} files, budget {BUDGET // 1024} KB)")
    if total >= BUDGET:
        print("OVER BUDGET")
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
