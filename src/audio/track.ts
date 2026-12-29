/**
 * Optional player-supplied soundtrack (public/assets/music/README.md): loops one section in fights
 * and another in cutscenes. Without a file, `set` does nothing and the synth score plays.
 */
export type TrackMode = "fight" | "scene" | null;

export class Track {
  private buffer: AudioBuffer | null = null;
  private parts: { fight?: number[]; scene?: number[] } = {};
  private playing: { mode: TrackMode; src: AudioBufferSourceNode; gain: GainNode } | null = null;
  private dest: AudioNode | null = null;

  load(ctx: BaseAudioContext, dest: AudioNode): void {
    this.dest = dest;
    const base = `${import.meta.env.BASE_URL}assets/music/theme`;
    const audio = async (ext: string) => {
      const r = await fetch(`${base}.${ext}`);
      // A dev server answers a missing file with the page itself.
      if (!r.ok || r.headers.get("content-type")?.includes("text/html")) return null;
      return ctx.decodeAudioData(await r.arrayBuffer());
    };
    void (async () => {
      const buffer = (await audio("ogg").catch(() => null)) ?? (await audio("mp3").catch(() => null));
      if (!buffer) return;
      this.parts = await fetch(`${base}.json`)
        .then((r) => r.json())
        .catch(() => ({}));
      this.buffer = buffer; // last, so the first cutscene already has its section
    })();
  }

  /** Returns true while the track is carrying the music. */
  set(mode: TrackMode): boolean {
    const buffer = this.buffer;
    const dest = this.dest;
    if (!buffer || !dest) return false;
    if ((this.playing?.mode ?? null) === mode) return mode !== null;
    // One continuous song: going into or out of a cutscene never starts it again.
    if (mode && this.playing) {
      this.playing.mode = mode;
      return true;
    }
    const ctx = dest.context;
    const t = ctx.currentTime;
    if (this.playing) {
      this.playing.gain.gain.setTargetAtTime(0, t, 0.4);
      this.playing.src.stop(t + 2);
      this.playing = null;
    }
    if (!mode) return false;
    const [start = 0, end = 0] = this.parts[mode] ?? [];
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.loopStart = Math.min(Math.max(0, start), buffer.duration);
    src.loopEnd = end > start ? Math.min(end, buffer.duration) : buffer.duration;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    // The music bus is mixed for a quiet synth score; a mastered recording needs a little lift.
    gain.gain.setTargetAtTime(2.2, t, 0.5);
    src.connect(gain).connect(dest);
    src.start(t, src.loopStart);
    this.playing = { mode, src, gain };
    return true;
  }
}
