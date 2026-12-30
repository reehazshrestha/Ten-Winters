/**
 * Cutscene shot data (docs/03-CUTSCENES.md). Each scene is a list of shots; a shot can stage the
 * two actors (rooftop x/z, facing yaw, body clip), drive the camera from/to, show a black screen
 * or a title card, and play a list of dialogue ids. Shot length comes from the lines (voice or
 * reading estimate) plus a 0.4 s hold; shots without lines run for `dur` seconds.
 */
import type { StageId } from "../world/Stages";

export type V3 = [number, number, number];

export interface ActorPose {
  /** Rooftop x / z (y is always the roof, 0). */
  at: [number, number];
  yaw: number;
  /** Logical body clip (idle, guard, finished, rise, ...). */
  clip: string;
  /** Glide to this roof x / z over the shot. */
  to?: [number, number];
  /** Peak height of a leap made during the shot. */
  hop?: number;
  /** Clip to change to part-way (t = 0..1 of the shot): run in, then cut. */
  then?: { clip: string; t: number };
  /** Draw the sword trail. */
  trail?: boolean;
}

export interface ShotCamera {
  from: V3;
  to: V3;
  lookFrom: V3;
  lookTo: V3;
  fovFrom?: number;
  fovTo?: number;
}

export interface ShotSpec {
  /** Where Ren's sword is: in the hand (default), in the scabbard, or moving between during the shot. */
  sword?: "out" | "in" | "draw" | "sheathe";
  /** Place the shot is filmed (set from its scene). */
  stage?: StageId;
  /** The gate doors swing open over the shot ("open" = already standing open). */
  gate?: "opening" | "open";
  id: string;
  /** Dialogue line ids in order. */
  lines?: string[];
  /** Fixed length for a shot without lines; minimum length when it has lines. */
  dur?: number;
  /** Extra pause after the last line (default 0.4 s). */
  hold?: number;
  camera?: ShotCamera;
  player?: ActorPose;
  boss?: ActorPose;
  hidePlayer?: boolean;
  hideBoss?: boolean;
  black?: boolean;
  titleCard?: string;
  /** Moments (0..1 of the shot) where the blades meet, or someone takes off or lands. */
  beats?: { t: number; kind: "clash" | "swing" | "jump" | "land" }[];
  /** Sky for this shot and the rest of its scene (default: the fight's own). */
  sky?: { time: "night" | "dawn" | "day" | "dusk"; weather: "snow" | "clear" };
}

export interface SceneSpec {
  id: string;
  stage: StageId;
  shots: ShotSpec[];
}

/** Ren faces the keep (-z); the boss faces Ren (+z). */
const r = (x: number, z: number, clip = "idle"): ActorPose => ({ at: [x, z], yaw: Math.PI, clip });
const b = (x: number, z: number, clip = "idle", yaw = 0): ActorPose => ({ at: [x, z], yaw, clip });
const cam = (from: V3, to: V3, lookFrom: V3, lookTo: V3 = lookFrom, fovFrom?: number, fovTo?: number): ShotCamera => ({
  from,
  to,
  lookFrom,
  lookTo,
  fovFrom,
  fovTo,
});

const STORM = { time: "night", weather: "snow" } as const;
const DAY = { time: "day", weather: "clear" } as const;

/**
 * Cold open: the last duel, seen before the story explains it. Ren against the general under a
 * clear sky: stand-off, charge, blades, a leap, a lock, eyes, and both of them passing through.
 */
const DUEL: ShotSpec[] = [
  { id: "D-1", dur: 2.8, sky: DAY, player: r(0, 4), boss: b(0, -4),
    camera: cam([1.3, 1.9, 6.6], [0.9, 1.7, 5.8], [0, 1.3, -4], [0, 1.3, -4], 46, 42) },
  { id: "D-2", dur: 1.3, sky: DAY, player: r(0, 4, "guard"), boss: { ...b(0, -4), to: [0, 1.6] },
    camera: cam([1.6, 0.35, 0.5], [1.4, 0.4, 2.6], [0, 1.0, -2], [0, 1.2, 1.4], 58, 52) },
  { id: "D-3", dur: 1.4, sky: DAY, player: { ...r(0, 3.3), to: [0, 2.2], then: { clip: "attack1", t: 0.3 }, trail: true }, boss: { ...b(0, 0.1), to: [0, 1.0], then: { clip: "overhead", t: 0.2 }, trail: true },
    beats: [{ t: 0.05, kind: "swing" }, { t: 0.45, kind: "clash" }],
    camera: cam([2.9, 1.2, 1.9], [2.3, 1.15, 1.8], [0, 1.25, 1.65], [0, 1.25, 1.65], 44, 40) },
  { id: "D-4", dur: 1.5, sky: DAY, player: { ...r(0, 2.9, "jumpAtk"), to: [0, 0.5], hop: 1.7, trail: true }, boss: b(0, -0.6, "guard"),
    beats: [{ t: 0.03, kind: "jump" }, { t: 0.62, kind: "clash" }, { t: 0.95, kind: "land" }],
    camera: cam([3.1, 0.4, 1.4], [2.7, 0.5, 0.4], [0, 1.5, 1.4], [0, 1.2, 0.3], 54, 50) },
  { id: "D-5", dur: 1.8, sky: DAY, player: { ...r(0, 0.9, "attack2"), trail: true }, boss: { ...b(0, -0.75, "combo"), trail: true },
    beats: [{ t: 0.25, kind: "clash" }, { t: 0.55, kind: "clash" }, { t: 0.85, kind: "clash" }],
    camera: cam([-2.6, 1.5, 1.8], [-2.3, 1.4, -0.9], [0, 1.3, 0.1], [0, 1.3, 0.1], 46, 42) },
  { id: "D-6", dur: 1.4, sky: DAY, player: r(0, 2.4), boss: b(0, -2.4), hideBoss: true,
    camera: cam([0.3, 1.42, 0.9], [0.18, 1.4, 1.15], [0, 1.39, 2.16], [0, 1.39, 2.16], 28, 24) },
  { id: "D-7", dur: 1.2, sky: DAY, player: r(0, 2.4), boss: b(0, -2.4), hidePlayer: true,
    camera: cam([0.35, 1.55, -0.5], [0.22, 1.56, -0.75], [0, 1.68, -2.14], [0, 1.68, -2.14], 32, 28) },
  { id: "D-8", dur: 1.6, sky: DAY, player: { ...r(0.5, 3.2), to: [0.5, -2.6], then: { clip: "attack3", t: 0.3 }, trail: true }, boss: { ...b(-0.5, -3.2), to: [-0.5, 2.6], then: { clip: "overhead", t: 0.25 }, trail: true },
    beats: [{ t: 0.05, kind: "swing" }, { t: 0.5, kind: "clash" }],
    camera: cam([4.6, 0.6, 0.6], [4.0, 0.75, -0.4], [0, 1.15, 0], [0, 1.15, 0], 56, 50) },
  { id: "D-9", dur: 2.6, sky: DAY, player: r(0.5, -2.6), boss: b(-0.5, 2.6, "guard", Math.PI),
    camera: cam([2.6, 0.9, 5.0], [2.3, 1.2, 4.6], [0, 1.15, -0.6], [0, 1.15, -0.6], 46, 42) },
];

/**
 * Ren's face. Ren looks toward -z, so the camera has to stand on the boss's side of Ren; a camera
 * behind him films the back of a helmet while he talks.
 */
const face = (z: number, side = 0.45, dist = 1.3): ShotCamera => {
  const head: V3 = [0, 1.38, z - 0.24];
  return cam([side, 1.42, z - 0.24 - dist], [side * 0.75, 1.41, z - 0.24 - dist * 0.86], head, head, 32, 29);
};

const LIST: SceneSpec[] = [
  { id: "C00D", stage: "keep", shots: DUEL },
  {
    id: "C00",
    stage: "gate",
    shots: [
      {
        id: "C00-1", sword: "in",
        black: true,
        lines: ["c00_01"],
        dur: 2,
        sky: STORM,
        hidePlayer: true,
        hideBoss: true,
        camera: cam([0, 3, 10], [0, 3, 9.5], [0, 2, -5]),
      },
      {
        id: "C00-2", sword: "in",
        lines: ["c00_02"],
        sky: STORM,
        hidePlayer: true,
        hideBoss: true,
        camera: cam([6, 1.2, 1], [1.6, 1.6, -5.5], [0, 3.6, -14], [0, 2.6, -14], 56, 48),
      },
      {
        id: "C00-3", sword: "in",
        lines: ["c00_03"],
        sky: STORM,
        player: r(0, -10.6),
        hideBoss: true,
        camera: face(-10.6, 0.9, 1.3),
      },
      {
        id: "C00-4", sword: "in",
        dur: 3.4,
        sky: STORM,
        titleCard: "十冬",
        player: r(0, -9),
        hideBoss: true,
        camera: cam([-0.6, 1.5, -5.6], [-2.2, 4.6, -1.5], [0, 2.2, -13.8], [0, 3.6, -13.8], 50, 56),
      },
      {
        id: "C00-5", sword: "in",
        lines: ["c00_04"],
        player: { ...r(0, 8.5), to: [0, 3.6], then: { clip: "idle", t: 0.85 } },
        hideBoss: true,
        camera: cam([1.5, 1.7, 11.6], [1.0, 1.75, 6.9], [0, 1.9, -13.8], [0, 1.9, -13.8], 44, 42),
      },
    ],
  },
  {
    id: "C01",
    stage: "gate",
    shots: [
      {
        id: "C01-1", sword: "in",
        lines: ["c01_01"],
        player: r(0, 3.4),
        boss: b(0, -1.5),
        camera: cam([0.85, 1.7, 4.7], [0.75, 1.65, 4.3], [0, 1.35, -1.5]),
      },
      {
        id: "C01-2", sword: "in",
        lines: ["c01_02"],
        player: r(0, 3.4),
        boss: b(0, -1.5),
        camera: face(3.4),
      },
      {
        id: "C01-3", sword: "in",
        lines: ["c01_03", "c01_04"],
        player: r(0, 3.4),
        boss: b(0, -1.5),
        camera: cam([0.4, 1.68, 0.55], [0.3, 1.68, 0.3], [0, 1.68, -1.25], [0, 1.68, -1.25], 42, 38),
      },
      {
        id: "C01-4", sword: "draw",
        lines: ["c01_05"],
        player: r(0, 3.4),
        boss: b(0, -1.5, "guard"),
        camera: cam([1.5, 0.8, 0.9], [1.1, 0.95, 0.35], [0, 1.55, -1.5], [0, 1.55, -1.5], 50, 52),
      },
    ],
  },
  {
    id: "C02",
    stage: "gate",
    shots: [
      {
        id: "C02-1",
        lines: ["c02_01"],
        player: r(0, 1.5),
        boss: b(0, -0.8, "staggerEnd"),
        camera: cam([3.4, 1.35, 1.6], [3.0, 1.25, 1.2], [0, 0.9, 0.3], [0, 0.9, 0.3], 46, 44),
      },
      {
        id: "C02-2",
        lines: ["c02_02"],
        player: r(0, 1.5),
        boss: b(0, -0.8, "staggerEnd"),
        camera: face(1.5, 0.6, 1.2),
      },
      {
        id: "C02-3",
        lines: ["c02_03"],
        player: r(0, 1.5),
        boss: b(0, -0.8, "staggerEnd"),
        camera: cam([0.8, 1.15, 0.9], [0.65, 1.05, 0.6], [0, 0.9, -0.8], [0, 0.9, -0.8], 44, 42),
      },
      {
        id: "C02-4",
        dur: 2.6,
        player: r(0, 1.5),
        boss: b(0, -0.8, "staggerEnd"),
        camera: face(1.5, -0.55, 1.15),
      },
      {
        id: "C02-5", sword: "sheathe",
        lines: ["c02_04", "c02_05"],
        player: r(0, 1.5),
        boss: b(0, -0.8, "staggerEnd"),
        camera: cam([2.6, 1.5, 3.4], [2.0, 1.5, 2.8], [0, 1.2, 0], [0, 1.2, 0], 48, 46),
      },
    ],
  },
  {
    id: "C03",
    stage: "grove",
    shots: [
      {
        id: "C03-0", sword: "in",
        dur: 2.6,
        black: true,
        titleCard: "竹の道  The Bamboo Way",
        hidePlayer: true,
        hideBoss: true,
      },
      {
        id: "C03-1", sword: "in",
        lines: ["c03_01"],
        player: r(0, 3.0),
        boss: b(1.5, 0.4, "idle", -0.5),
        camera: cam([0.9, 1.55, 2.9], [1.0, 1.52, 2.6], [1.45, 1.35, 0.5], [1.45, 1.35, 0.5], 46, 44),
      },
      {
        id: "C03-2", sword: "in",
        lines: ["c03_02", "c03_03"],
        player: r(0, 3.0),
        boss: b(1.5, 0.4, "idle", -0.5),
        camera: cam([3.2, 1.7, 3.6], [2.6, 1.6, 2.4], [0.7, 1.25, 1.2]),
      },
      {
        id: "C03-3", sword: "in",
        lines: ["c03_04"],
        player: r(0, 3.0),
        boss: b(1.5, 0.4, "idle", -0.5),
        camera: cam([0.6, 1.72, 2.25], [0.72, 1.72, 2.05], [1.38, 1.7, 0.62], [1.38, 1.7, 0.62], 36, 32),
      },
      {
        id: "C03-4", sword: "draw",
        lines: ["c03_05"],
        player: r(0, 3.0),
        boss: b(1.5, 0.4, "guard", -0.5),
        camera: cam([0.5, 1.5, 2.7], [0.65, 1.5, 2.45], [1.4, 1.35, 0.5], [1.4, 1.35, 0.5], 44, 42),
      },
    ],
  },
  {
    id: "C04",
    stage: "grove",
    shots: [
      {
        id: "C04-1",
        lines: ["c04_01"],
        player: r(0, 1.2),
        boss: b(0, -1.0, "staggerEnd"),
        camera: cam([1.8, 1.4, 1.6], [1.4, 1.25, 1.2], [0, 0.95, -0.6], [0, 0.95, -0.6], 46, 44),
      },
      {
        id: "C04-2",
        lines: ["c04_02"],
        player: r(0, 1.2),
        boss: b(0, -1.0, "staggerEnd"),
        camera: face(1.2, 0.6, 1.2),
      },
      {
        id: "C04-3",
        lines: ["c04_03"],
        player: r(0, 1.2),
        boss: b(0, -1.0, "staggerEnd"),
        camera: face(1.2, -0.55, 1.2),
      },
      {
        id: "C04-4", sword: "sheathe",
        lines: ["c04_04", "c04_05"],
        player: r(0, 1.2),
        boss: b(0, -1.0, "staggerEnd"),
        camera: cam([0.9, 1.15, 0.7], [0.7, 1.05, 0.35], [0, 0.9, -1.0], [0, 0.9, -1.0], 40, 36),
      },
    ],
  },
  {
    id: "C05",
    stage: "court",
    shots: [
      {
        id: "C05-0", sword: "in",
        dur: 2.6,
        black: true,
        titleCard: "天守の下  The Foot of the Keep",
        hidePlayer: true,
        hideBoss: true,
      },
      {
        id: "C05-1", sword: "in",
        lines: ["c05_01"],
        player: r(0, 4.2),
        boss: b(0, -2.2),
        camera: cam([0.9, 1.75, 6.2], [0.7, 1.6, 4.4], [0, 1.35, -2.2], [0, 1.35, -2.2], 52, 48),
      },
      {
        id: "C05-1b", sword: "in",
        lines: ["c05_02"],
        player: r(0, 4.2),
        boss: b(0, -2.2),
        camera: face(4.2, -0.5),
      },
      {
        id: "C05-2", sword: "in",
        lines: ["c05_03"],
        player: r(0, 4.2),
        boss: b(0, -2.2),
        camera: cam([0.5, 1.75, -0.4], [0.4, 1.72, -0.75], [0, 1.7, -2.2], [0, 1.7, -2.2], 42, 38),
      },
      {
        id: "C05-3", sword: "in",
        lines: ["c05_04"],
        player: r(0, 4.2),
        boss: b(0, -2.2),
        camera: face(4.2),
      },
      {
        id: "C05-4", sword: "draw",
        lines: ["c05_05"],
        player: r(0, 4.2),
        boss: b(0, -2.2, "guard"),
        camera: cam([1.8, 1.0, -0.2], [1.4, 1.15, -0.8], [0, 1.6, -2.2], [0, 1.6, -2.2], 50, 52),
      },
    ],
  },
  {
    id: "C06",
    stage: "court",
    shots: [
      {
        id: "C06-1",
        lines: ["c06_01"],
        player: r(0, 2.2),
        boss: b(0, -1.8, "staggerEnd"),
        camera: cam([1.9, 1.25, 0.4], [1.6, 1.15, 0.0], [0, 0.95, -1.8], [0, 0.95, -1.8], 46, 44),
      },
      {
        id: "C06-2",
        lines: ["c06_02"],
        player: r(0, 2.2),
        boss: b(0, -1.8, "rise"),
        camera: cam([1.2, 1.2, -0.2], [2.0, 1.6, -1.2], [0, 1.5, -1.8], [0, 1.65, -1.8], 46, 50),
      },
    ],
  },
  {
    id: "C07",
    stage: "court",
    shots: [
      {
        id: "C07-1", sword: "sheathe",
        lines: ["c07_01"],
        player: r(0, 1.6),
        boss: b(0, -1.4, "staggerEnd"),
        camera: cam([2.3, 1.3, 1.2], [1.8, 1.2, 0.6], [0, 0.9, -0.8], [0, 0.9, -0.8], 46, 44),
      },
      {
        id: "C07-2", sword: "in",
        lines: ["c07_02"],
        player: r(0, 1.6),
        boss: b(0, -1.4, "staggerEnd"),
        camera: face(1.6, 0.55, 1.2),
      },
    ],
  },
  {
    id: "C08A",
    stage: "court",
    shots: [
      {
        id: "C08A-1", sword: "in",
        lines: ["c08a_01"],
        player: r(0, 1.4),
        boss: b(0, -1.2, "staggerEnd"),
        camera: cam([2.4, 1.5, 1.0], [2.0, 1.35, 0.5], [0, 0.9, -0.7], [0, 0.9, -0.7], 46, 44),
      },
      {
        id: "C08A-2", sword: "in",
        lines: ["c08a_02"],
        player: r(0, 1.4),
        boss: b(0, -1.2, "staggerEnd"),
        camera: face(1.4, 0.55, 1.2),
      },
      {
        id: "C08A-3", sword: "in",
        dur: 4,
        player: r(0, 1.4),
        boss: b(0, -1.2, "staggerEnd"),
        camera: cam([4.5, 1.6, 5.0], [5.5, 3.4, 7.0], [0, 1.2, -1], [0, 2.0, -12], 48, 52),
      },
    ],
  },
  {
    id: "C08K",
    stage: "court",
    shots: [
      {
        id: "C08K-1", sword: "draw",
        lines: ["c08b_01"],
        player: r(0, 1.4),
        boss: b(0, -1.2, "staggerEnd"),
        camera: cam([1.8, 1.4, 0.8], [1.5, 1.25, 0.4], [0, 0.9, -0.8], [0, 0.9, -0.8], 44, 42),
      },
    ],
  },
  {
    id: "C08B",
    stage: "court",
    shots: [
      {
        id: "C08B-1", sword: "sheathe",
        dur: 3,
        player: r(0, 1.4),
        boss: b(0, -1.2, "dead"),
        camera: cam([2.6, 2.0, 1.0], [2.2, 2.3, 0.6], [0, 0.3, -0.8], [0, 0.3, -0.8], 46, 44),
      },
      {
        id: "C08B-2", sword: "in",
        lines: ["c08b_02"],
        player: r(0, 1.4),
        boss: b(0, -1.2, "dead"),
        camera: face(1.4, -0.5, 1.3),
      },
    ],
  },
];

export const SCENES = new Map<string, SceneSpec>(LIST.map((s) => [s.id, s]));

/** Collect the shots for a list of scene ids, in order. Unknown ids are ignored. */
export function shotsForScenes(ids: string[]): ShotSpec[] {
  const out: ShotSpec[] = [];
  for (const id of ids) {
    const s = SCENES.get(id);
    if (s) out.push(...s.shots.map((shot) => ({ ...shot, stage: s.stage })));
  }
  return out;
}
