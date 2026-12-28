/**
 * Recorded CC0 sword and impact sounds (docs/CREDITS.md), played over the synth mix.
 * Until a file has loaded, `play` returns false and the caller uses its synth voice.
 */

const FILES = {
  clash: ["clash"],
  ring: ["impact_metal_medium_0", "impact_metal_medium_1", "impact_metal_medium_2"],
  heavy: ["impact_metal_heavy_0", "impact_metal_heavy_1", "impact_metal_heavy_2"],
  plate: ["impact_plate_heavy_0", "impact_plate_heavy_1", "impact_plate_heavy_2"],
  punch: ["impact_punch_heavy_0", "impact_punch_heavy_1", "impact_punch_heavy_2"],
  swing: ["swing_0", "swing_1", "swing_2"],
  slice: ["slice"],
  snow: ["footstep_snow_0", "footstep_snow_1", "footstep_snow_2", "footstep_snow_3", "footstep_snow_4"],
} as const;

export type SampleName = keyof typeof FILES;

export class Samples {
  private readonly buffers = new Map<SampleName, AudioBuffer[]>();
  private turn = 0;

  load(ctx: BaseAudioContext): void {
    for (const [name, files] of Object.entries(FILES) as [SampleName, readonly string[]][])
      for (const file of files)
        fetch(`${import.meta.env.BASE_URL}assets/sfx/${file}.ogg`)
          .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${r.status} ${file}`))))
          .then((data) => ctx.decodeAudioData(data))
          .then((b) => this.buffers.set(name, [...(this.buffers.get(name) ?? []), b]))
          .catch((e) => console.warn("sound not loaded", e));
  }

  /** Round-robin through the variants, with a little pitch jitter so repeats don't machine-gun. */
  play(dest: AudioNode, at: number, name: SampleName, gain = 1, rate = 1): boolean {
    const list = this.buffers.get(name);
    if (!list?.length) return false;
    const ctx = dest.context;
    const src = ctx.createBufferSource();
    src.buffer = list[this.turn++ % list.length];
    src.playbackRate.value = rate * (0.95 + Math.random() * 0.1);
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(g).connect(dest);
    src.start(at);
    return true;
  }
}
