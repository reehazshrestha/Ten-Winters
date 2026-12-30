/** Story bosses: the general's move set, re-weighted. Numbers from docs/02-BOSSES.md. */
import type { BodyVariant } from "../chars/Fighter";
import type { TimeOfDay, Weather } from "../world/Atmosphere";
import type { StageId } from "../world/Stages";
import type { DifficultyValues } from "../game/difficulty";

export type BossMove = "combo" | "comboDelay" | "overhead" | "thrust" | "leap" | "sweep" | "grab" | "flurry";

/** The arena's time, weather and lighting for one story fight (docs/02-BOSSES.md). */
export interface ArenaMood {
  /** Where the fight happens. */
  stage?: StageId;
  time: TimeOfDay;
  weather: Weather;
  /** Snow amount as a fraction of full snowfall (0 = none). */
  snow?: number;
  /** Wind multiplier on the weather's own wind. */
  wind?: number;
  /** The paper lanterns burn at fight start; false puts them out. */
  lanternsOut?: boolean;
  /** Cold blue moonlight (Kagemaru). */
  blueMoon?: boolean;
}

export interface BossProfile {
  /** Drum-kit id for the score ("jinpachi", "kagemaru", "masatora"). */
  id: "jinpachi" | "kagemaru" | "masatora";
  kanji: string;
  latin: string;
  /** Deathblows needed. */
  lives: 1 | 2;
  /** Multipliers on the chosen difficulty. */
  vitality: number;
  posture: number;
  tempo: number;
  gap: number;
  /** Moves this boss may use; absent = all of the general's. */
  allowed?: BossMove[];
  /** Pick weights; absent = the general's own. */
  picks?: DifficultyValues["picks"]["p1"];
  /** Scripted opening moves after the leap. */
  opening?: string[];
  /** Body variant on the general's body. */
  body?: BodyVariant;
  /** Arena mood while this boss is fought. */
  arena?: ArenaMood;
  /** First-time one-line teaching prompts, keyed by the attack they teach. */
  teach?: Record<string, string>;
  /** Long idle pauses between exchanges. */
  longIdle?: boolean;
  /** A drink after winning an exchange: chance and seconds open. */
  drink?: { chance: number; duration: number };
  /** Vanish-and-strike once vitality falls below this fraction. */
  vanish?: { below: number };
}

export const JINPACHI: BossProfile = {
  id: "jinpachi",
  // Starting values from 02-BOSSES.md were tuned up for a one-life boss: a masher could outlast 0.6/0.7. With the revive cutscene giving the player a second life, a 20-seed masher sample set vitality 3.0, tempo 1.1 and gap 0.65 while learners and casual players still win.
  kanji: "甚八", latin: "Jinpachi the Gatekeeper", lives: 1, vitality: 3.0, posture: 1.5, tempo: 1.1, gap: 0.65,
  allowed: ["combo", "overhead", "thrust"],
  picks: { combo: 0.45, overhead: 0.35, thrust: 0.12, idle: 0.08 },
  opening: ["combo", "overhead", "thrust"],
  body: { height: 1.04, noHelmet: true, noMenpo: true, noCape: true, tint: [0.85, 0.6, 0.42] },
  arena: { stage: "gate", time: "dusk", weather: "clear", snow: 0.25, wind: 0.6, lanternsOut: false },
  teach: {
    overhead: "Tap {block} as it lands",
    thrust: "危 — perilous: cannot be blocked. Deflect or step into it",
  },
  longIdle: true,
  drink: { chance: 0.6, duration: 1.8 },
};

export const KAGEMARU: BossProfile = {
  id: "kagemaru",
  // Tuned up from the starting 0.75/0.85 so the one-life captain can beat a masher; with the revive second life, vitality 2.3, tempo 1.12 and gap 0.65 keep masher wins to 1 in 20 while learners and casual players still win.
  kanji: "影丸", latin: "Kagemaru the Masked", lives: 1, vitality: 2.3, posture: 1.3, tempo: 1.12, gap: 0.65,
  allowed: ["flurry", "comboDelay", "thrust", "sweep", "combo"],
  picks: { flurry: 0.22, comboDelay: 0.22, thrust: 0.24, sweep: 0.18, combo: 0.14 },
  opening: ["thrust", "comboDelay", "sweep", "flurry"],
  body: { height: 0.97, noHorns: true, tint: [0.18, 0.18, 0.22] },
  arena: { stage: "grove", time: "night", weather: "snow", snow: 0.5, wind: 1.8, lanternsOut: true, blueMoon: true },
  vanish: { below: 0.5 },
};

export const MASATORA: BossProfile = {
  id: "masatora",
  kanji: "鬼影 正虎", latin: "Onikage Masatora", lives: 2, vitality: 1, posture: 1, tempo: 1, gap: 1,
  body: undefined,
  arena: { stage: "court", time: "night", weather: "blizzard" },
};
