/**
 * Time of day and weather. One set of shared sky uniforms plus the lights, fog, cloud tint, colour
 * grade and precipitation, eased between presets. The disc that is the moon by night is the sun by
 * day: same place in the sky, so shadows and rim light stay where they were tuned.
 */
import * as THREE from "three";

export type Rgb = [number, number, number];
export type TimeOfDay = "dusk" | "night" | "dawn" | "day";
export type Weather = "snow" | "blizzard" | "rain" | "clear";

/** Shared by every material that draws the sky: mutated in place, never replaced. */
export const SKY = {
  uZenith: { value: new THREE.Color() },
  uHorizon: { value: new THREE.Color() },
  uBandWide: { value: new THREE.Color() },
  uBandCore: { value: new THREE.Color() },
  uDisc: { value: new THREE.Color() },
  uHalo: { value: new THREE.Color() },
  uStars: { value: 1 },
  uCraters: { value: 1 },
  uCloud: { value: new THREE.Color() },
  uCloudTint: { value: new THREE.Color(1, 1, 1) },
};

export interface Look {
  zenith: Rgb;
  horizon: Rgb;
  bandWide: Rgb;
  bandCore: Rgb;
  disc: Rgb;
  halo: Rgb;
  stars: number;
  craters: number;
  cloud: Rgb;
  cloudTint: Rgb;
  fog: Rgb;
  fogDensity: number;
  key: Rgb;
  keyPower: number;
  skyLight: Rgb;
  groundLight: Rgb;
  ambient: number;
  fill: Rgb;
  /** Grade: tint of the shadows and mid-tones, gain of the highlights, saturation, exposure. */
  tint: Rgb;
  gain: Rgb;
  saturation: number;
  exposure: number;
}

const TIMES: Record<TimeOfDay, Look> = {
  night: {
    zenith: [0.0025, 0.0035, 0.009], horizon: [0.016, 0.024, 0.042], bandWide: [0.05, 0.068, 0.1], bandCore: [0.12, 0.14, 0.17],
    disc: [1.15, 1.2, 1.3], halo: [1, 1, 1], stars: 1, craters: 1, cloud: [0.005, 0.007, 0.013], cloudTint: [1, 1, 1],
    fog: [0.0033, 0.0056, 0.0116], fogDensity: 0.0068, key: [0.52, 0.64, 1], keyPower: 3.0, skyLight: [0.016, 0.034, 0.078], groundLight: [0.002, 0.0024, 0.004], ambient: 0.55, fill: [0.15, 0.23, 0.55],
    tint: [0.86, 0.98, 1.1], gain: [1.06, 1.0, 0.94], saturation: 0.74, exposure: 0.92,
  },
  dusk: {
    zenith: [0.018, 0.012, 0.045], horizon: [0.22, 0.07, 0.04], bandWide: [0.45, 0.15, 0.04], bandCore: [0.9, 0.35, 0.08],
    disc: [3.0, 1.35, 0.45], halo: [2.2, 1.0, 0.35], stars: 0.15, craters: 0, cloud: [0.07, 0.022, 0.03], cloudTint: [3.2, 1.5, 0.9],
    fog: [0.05, 0.022, 0.022], fogDensity: 0.0072, key: [1, 0.5, 0.22], keyPower: 3.6, skyLight: [0.1, 0.06, 0.14], groundLight: [0.02, 0.01, 0.006], ambient: 0.9, fill: [0.3, 0.2, 0.42],
    tint: [0.94, 0.94, 1.04], gain: [1.12, 0.98, 0.86], saturation: 0.92, exposure: 0.95,
  },
  dawn: {
    zenith: [0.03, 0.06, 0.14], horizon: [0.3, 0.17, 0.2], bandWide: [0.35, 0.2, 0.17], bandCore: [0.8, 0.52, 0.34],
    disc: [2.6, 1.9, 1.3], halo: [1.7, 1.2, 0.9], stars: 0.08, craters: 0, cloud: [0.16, 0.09, 0.11], cloudTint: [3.6, 2.6, 2.6],
    fog: [0.11, 0.085, 0.11], fogDensity: 0.0078, key: [1, 0.72, 0.56], keyPower: 3.0, skyLight: [0.2, 0.2, 0.34], groundLight: [0.04, 0.026, 0.02], ambient: 1.1, fill: [0.42, 0.42, 0.62],
    tint: [0.96, 0.97, 1.05], gain: [1.08, 1.0, 0.93], saturation: 0.86, exposure: 0.95,
  },
  day: {
    zenith: [0.09, 0.19, 0.4], horizon: [0.38, 0.46, 0.55], bandWide: [0.1, 0.11, 0.12], bandCore: [0.3, 0.3, 0.28],
    disc: [4.0, 3.7, 3.1], halo: [1.6, 1.5, 1.3], stars: 0, craters: 0, cloud: [0.42, 0.46, 0.52], cloudTint: [4.6, 4.6, 4.8],
    fog: [0.24, 0.3, 0.38], fogDensity: 0.0058, key: [1, 0.93, 0.82], keyPower: 2.5, skyLight: [0.36, 0.45, 0.6], groundLight: [0.09, 0.075, 0.06], ambient: 1.2, fill: [0.55, 0.62, 0.75],
    tint: [0.98, 1.0, 1.02], gain: [1.03, 1.0, 0.95], saturation: 0.78, exposure: 0.82,
  },
};

interface Sky {
  look: Look;
  /** Precipitation: fraction of flakes, fall speed, streak (0 flake, 1 rain drop), wind gain. */
  amount: number;
  fall: number;
  streak: number;
  wind: number;
}

const WEATHER: Record<Weather, { amount: number; fall: number; streak: number; wind: number; fog: number; dim: number }> = {
  snow: { amount: 0.8, fall: 1, streak: 0, wind: 1, fog: 1, dim: 1 },
  blizzard: { amount: 1, fall: 1.6, streak: 0, wind: 2.2, fog: 2.3, dim: 0.75 },
  rain: { amount: 0.9, fall: 11, streak: 1, wind: 0.6, fog: 1.7, dim: 0.68 },
  clear: { amount: 0.04, fall: 0.6, streak: 0, wind: 0.5, fog: 0.55, dim: 1.08 },
};

/** "auto": the duel starts at dusk in falling snow and runs through the night to morning. */
const CYCLE: { time: TimeOfDay; weather: Weather }[] = [
  { time: "night", weather: "snow" },
  { time: "night", weather: "blizzard" },
  { time: "dawn", weather: "clear" },
  { time: "day", weather: "snow" },
  { time: "dusk", weather: "rain" },
];
const CYCLE_SECONDS = 75;

const scaled = (c: Rgb, k: number): Rgb => [c[0] * k, c[1] * k, c[2] * k];

export interface Mood {
  time: TimeOfDay;
  weather: Weather;
  /** Snow amount as a fraction of full snowfall. */
  snow?: number;
  /** Wind multiplier on the weather's own wind. */
  wind?: number;
  /** Cold blue moonlight. */
  blueMoon?: boolean;
}

const blueMoonLook = (l: Look): Look => ({
  ...l,
  disc: [l.disc[0] * 0.75, l.disc[1] * 0.95, l.disc[2] * 1.35],
  halo: [l.halo[0] * 0.7, l.halo[1] * 0.9, l.halo[2] * 1.3],
  key: [l.key[0] * 0.75, l.key[1] * 0.95, l.key[2] * 1.3],
  skyLight: [l.skyLight[0] * 0.8, l.skyLight[1] * 0.95, l.skyLight[2] * 1.4],
  fill: [l.fill[0] * 0.75, l.fill[1] * 0.95, l.fill[2] * 1.35],
  tint: [l.tint[0] * 0.88, l.tint[1] * 0.97, l.tint[2] * 1.16],
  gain: [l.gain[0] * 0.95, l.gain[1] * 1.0, l.gain[2] * 1.08],
});

export class Atmosphere {
  time: TimeOfDay | "auto" = "auto";
  weather: Weather | "auto" = "auto";
  // The automatic cycle starts somewhere different each visit.
  private clock = Math.floor(Math.random() * CYCLE.length) * CYCLE_SECONDS;
  private readonly now: Sky;
  private first = true;
  private mood: Mood | null = null;

  constructor() {
    this.now = structuredClone({ look: TIMES.night, ...WEATHER.snow });
  }

  /**
   * Story fight flavour: snow fraction, wind multiplier and blue moon. Time of day and weather are
   * never overridden, so menu, cutscenes and fights share one sky: the player's choice, or the cycle.
   */
  setMood(mood: Mood | null): void {
    this.mood = mood;
  }

  /** Eases toward the chosen preset and returns what to show this frame. */
  update(dt: number): Sky {
    this.clock += dt;
    const step = CYCLE[Math.floor(this.clock / CYCLE_SECONDS) % CYCLE.length];
    const m = this.mood;
    const time = this.time === "auto" ? step.time : this.time;
    const baseLook = TIMES[time];
    const weather = this.weather === "auto" ? step.weather : this.weather;
    const baseW = WEATHER[weather];
    const w = m
      ? {
          ...baseW,
          amount: m.snow !== undefined && weather === "snow" ? WEATHER.snow.amount * m.snow : baseW.amount,
          wind: baseW.wind * (m.wind ?? 1),
        }
      : baseW;
    const look = m?.blueMoon && time === "night" ? blueMoonLook(baseLook) : baseLook;
    // A menu choice lands quickly; the automatic cycle turns slowly.
    const k = this.first ? 1 : 1 - Math.exp(-dt * (this.time !== "auto" || this.weather !== "auto" ? 2.5 : 0.25));
    this.first = false;
    const out = this.now.look as unknown as Record<string, number | number[]>;
    const goal: Record<string, number | number[]> = {
      ...(look as unknown as Record<string, number | number[]>),
      fogDensity: look.fogDensity * w.fog,
      keyPower: look.keyPower * w.dim,
      disc: scaled(look.disc, Math.min(1, w.dim)),
    };
    for (const key in goal) {
      const g = goal[key];
      const c = out[key];
      if (typeof g === "number") out[key] = (c as number) + (g - (c as number)) * k;
      else (c as number[]).forEach((v, i) => ((c as number[])[i] = v + (g[i] - v) * k));
    }
    for (const key of ["amount", "fall", "streak", "wind"] as const) this.now[key] += (w[key] - this.now[key]) * k;

    const l = this.now.look;
    SKY.uZenith.value.fromArray(l.zenith);
    SKY.uHorizon.value.fromArray(l.horizon);
    SKY.uBandWide.value.fromArray(l.bandWide);
    SKY.uBandCore.value.fromArray(l.bandCore);
    SKY.uDisc.value.fromArray(l.disc);
    SKY.uHalo.value.fromArray(l.halo);
    SKY.uStars.value = l.stars;
    SKY.uCraters.value = l.craters;
    SKY.uCloud.value.fromArray(l.cloud);
    SKY.uCloudTint.value.fromArray(l.cloudTint);
    return this.now;
  }
}

export type AtmosphereState = ReturnType<Atmosphere["update"]>;
