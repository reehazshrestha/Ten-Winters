#!/bin/sh
# Turns downloaded takes (assets_src/voice_in/<line id>.mp3|wav|...) into the game's voice files:
# silence trimmed, loudness matched, mono OGG.
cd "$(dirname "$0")/../.." || exit 1
n=0
for f in assets_src/voice_in/*; do
  [ -f "$f" ] || continue
  id=$(basename "$f"); id=${id%.*}
  if [ ! -f "public/audio/voice/$id.ogg" ]; then echo "skipped $f: no line called $id"; continue; fi
  ffmpeg -v error -y -i "$f" -af "silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse,loudnorm=I=-18:TP=-1.5:LRA=11" \
    -ac 1 -ar 24000 -c:a libvorbis -q:a 4 "public/audio/voice/$id.ogg" && n=$((n + 1))
done
echo "imported $n line(s)"
