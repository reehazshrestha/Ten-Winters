/** Story bosses: the general's move set, re-weighted. Numbers from docs/02-BOSSES.md. */
import type { DifficultyValues } from "../game/difficulty";

export interface BossProfile {
  kanji: string;
  latin: string;
  /** Deathblows needed. */
  lives: 1 | 2;
  /** Multipliers on the chosen difficulty. */
  vitality: number;
  posture: number;
  tempo: number;
  gap: number;
  /** Pick weights; absent = the general's own. */
  picks?: DifficultyValues["picks"]["p1"];
  /** Scripted opening moves after the leap. */
  opening?: string[];
}

export const JINPACHI: BossProfile = {
  kanji: "甚八", latin: "Jinpachi the Gatekeeper", lives: 1, vitality: 0.6, posture: 0.7, tempo: 0.88, gap: 1.4,
  picks: { combo: 0.45, overhead: 0.35, thrust: 0.12, idle: 0.08 },
  opening: ["combo", "overhead", "thrust"],
};

export const KAGEMARU: BossProfile = {
  kanji: "影丸", latin: "Kagemaru the Masked", lives: 1, vitality: 0.75, posture: 0.85, tempo: 1.08, gap: 0.75,
  picks: { flurry: 0.22, comboDelay: 0.22, thrust: 0.24, sweep: 0.18, combo: 0.14 },
  opening: ["thrust", "comboDelay", "sweep", "flurry"],
};

export const MASATORA: BossProfile = { kanji: "鬼影 正虎", latin: "Onikage Masatora", lives: 2, vitality: 1, posture: 1, tempo: 1, gap: 1 };
