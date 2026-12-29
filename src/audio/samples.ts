/**
 * Recorded CC0 sword, impact, footstep and weapon sounds (docs/CREDITS.md), layered over the
 * synth mix. Until a file has loaded, `play` returns false and the caller uses its synth voice.
 */

const FILES = {
  clang: ["clang_0", "clang_1", "clang_2", "clang_3", "clang_4"],
  blockThud: ["blockThud_0", "blockThud_1", "blockThud_2", "blockThud_3"],
  whoosh: ["whoosh_0", "whoosh_1", "whoosh_2", "whoosh_3"],
  whooshHeavy: ["whooshHeavy_0", "whooshHeavy_1", "whooshHeavy_2"],
  hitFlesh: ["hitFlesh_0", "hitFlesh_1", "hitFlesh_2", "hitFlesh_3"],
  snow: ["snow_0", "snow_1", "snow_2", "snow_3", "snow_4", "snow_5"],
  land: ["land_0", "land_1", "land_2", "land_3", "land_4", "land_5"],
  draw: ["draw_0", "draw_1"],
  sheathe: ["sheathe_0", "sheathe_1"],
  deathblow: ["deathblow_0", "deathblow_1"],
  guardBreak: ["guardBreak_0", "guardBreak_1"],
  ring: ["impact_metal_medium_0", "impact_metal_medium_1", "impact_metal_medium_2"],
  plate: ["impact_plate_heavy_0", "impact_plate_heavy_1", "impact_plate_heavy_2"],
  punch: ["impact_punch_heavy_0", "impact_punch_heavy_1", "impact_punch_heavy_2"],
  slice: ["slice"],
} as const;

export type SampleName = keyof typeof FILES;

export class Samples {
  private readonly buffers = new Map<SampleName, AudioBuffer[]>();
  private readonly last = new Map<SampleName, number>();

  load(ctx: BaseAudioContext): void {
    for (const [name, files] of Object.entries(FILES) as [SampleName, readonly string[]][])
      for (const file of files)
        fetch(`${import.meta.env.BASE_URL}assets/sfx/${file}.ogg`)
          .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${r.status} ${file}`))))
          .then((data) => ctx.decodeAudioData(data))
          .then((b) => this.buffers.set(name, [...(this.buffers.get(name) ?? []), b]))
          .catch((e) => console.warn("sound not loaded", e));
  }

  /**
   * Pick a random variant (never the same one twice running), with ±5% pitch jitter so repeats
   * don't machine-gun and a small chain pitch can still be layered on top.
   */
  play(dest: AudioNode, at: number, name: SampleName, gain = 1, rate = 1): boolean {
    const list = this.buffers.get(name);
    if (!list?.length) return false;
    let idx = Math.floor(Math.random() * list.length);
    if (list.length > 1 && idx === this.last.get(name)) {
      idx = (idx + 1 + Math.floor(Math.random() * (list.length - 1))) % list.length;
    }
    this.last.set(name, idx);
    const ctx = dest.context;
    const src = ctx.createBufferSource();
    src.buffer = list[idx];
    src.playbackRate.value = rate * (0.95 + Math.random() * 0.1);
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(g).connect(dest);
    src.start(at);
    return true;
  }
}
