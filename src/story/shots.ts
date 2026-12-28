/**
 * Cutscene shot data (docs/03-CUTSCENES.md). Each scene is a list of shots; a shot can stage the
 * two actors (rooftop x/z, facing yaw, body clip), drive the camera from/to, show a black screen
 * or a title card, and play a list of dialogue ids. Shot length comes from the lines (voice or
 * reading estimate) plus a 0.4 s hold; shots without lines run for `dur` seconds.
 */
export type V3 = [number, number, number];

export interface ActorPose {
  /** Rooftop x / z (y is always the roof, 0). */
  at: [number, number];
  yaw: number;
  /** Logical body clip (idle, guard, finished, rise, ...). */
  clip: string;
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
}

export interface SceneSpec {
  id: string;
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

const LIST: SceneSpec[] = [
  {
    id: "C00",
    shots: [
      {
        id: "C00-1",
        black: true,
        lines: ["c00_01"],
        dur: 2,
        hidePlayer: true,
        hideBoss: true,
        camera: cam([0, 3, 10], [0, 3, 9.5], [0, 2, -5]),
      },
      {
        id: "C00-2",
        lines: ["c00_02"],
        hidePlayer: true,
        hideBoss: true,
        camera: cam([7, 3.6, 9], [5.2, 2.8, 6.5], [-3.5, 3.0, -14], [-3.5, 3.2, -14], 52, 46),
      },
      {
        id: "C00-3",
        lines: ["c00_03"],
        player: r(0, 3.6),
        hideBoss: true,
        camera: cam([0.35, 0.85, 4.5], [0.25, 1.55, 4.25], [0, 0.85, 3.6], [0, 1.5, 3.6], 44, 40),
      },
      {
        id: "C00-4",
        dur: 3.2,
        titleCard: "雪刃",
        player: r(0, 3.8),
        boss: b(0, -2),
        camera: cam([-2.5, 3.2, 9], [-1.2, 2.9, 8], [-2.5, 2.4, -8], [-2.5, 2.4, -8], 52, 50),
      },
    ],
  },
  {
    id: "C01",
    shots: [
      {
        id: "C01-1",
        lines: ["c01_01"],
        player: r(0, 3.4),
        boss: b(0, -1.5),
        camera: cam([0.85, 1.7, 4.7], [0.75, 1.65, 4.3], [0, 1.35, -1.5]),
      },
      {
        id: "C01-2",
        lines: ["c01_02"],
        player: r(0, 3.4),
        boss: b(0, -1.5),
        camera: cam([0.75, 1.5, 4.4], [0.6, 1.5, 4.1], [0, 1.45, 3.4], [0, 1.45, 3.4], 46, 44),
      },
      {
        id: "C01-3",
        lines: ["c01_03", "c01_04"],
        player: r(0, 3.4),
        boss: b(0, -1.5),
        camera: cam([0.35, 1.5, 0.2], [0.25, 1.48, -0.05], [0, 1.45, -1.5], [0, 1.45, -1.5], 42, 38),
      },
      {
        id: "C01-4",
        lines: ["c01_05"],
        player: r(0, 3.4),
        boss: b(0, -1.5, "guard"),
        camera: cam([1.5, 0.8, 0.9], [1.1, 0.95, 0.35], [0, 1.55, -1.5], [0, 1.55, -1.5], 50, 52),
      },
    ],
  },
  {
    id: "C02",
    shots: [
      {
        id: "C02-1",
        lines: ["c02_01"],
        player: r(0, 1.5),
        boss: b(0, -0.8, "finished"),
        camera: cam([2.4, 1.35, 1.4], [2.0, 1.25, 1.0], [0, 0.85, -0.8], [0, 0.85, -0.8], 46, 44),
      },
      {
        id: "C02-2",
        lines: ["c02_02"],
        player: r(0, 1.5),
        boss: b(0, -0.8, "finished"),
        camera: cam([0.55, 1.5, 2.9], [0.42, 1.5, 2.65], [0, 1.45, 1.5], [0, 1.45, 1.5], 42, 40),
      },
      {
        id: "C02-3",
        lines: ["c02_03"],
        player: r(0, 1.5),
        boss: b(0, -0.8, "finished"),
        camera: cam([0.8, 1.15, 0.9], [0.65, 1.05, 0.6], [0, 0.9, -0.8], [0, 0.9, -0.8], 44, 42),
      },
      {
        id: "C02-4",
        dur: 2.6,
        player: r(0, 1.5),
        boss: b(0, -0.8, "finished"),
        camera: cam([0.55, 1.15, 2.4], [0.42, 1.12, 2.25], [0, 1.05, 1.5], [0, 1.05, 1.5], 42, 40),
      },
    ],
  },
  {
    id: "C03",
    shots: [
      {
        id: "C03-1",
        lines: ["c03_01"],
        player: r(0, 3.0),
        boss: b(1.5, 0.4, "idle", -0.5),
        camera: cam([2.9, 1.5, 1.4], [2.6, 1.45, 1.0], [1.5, 1.3, 0.4]),
      },
      {
        id: "C03-2",
        lines: ["c03_02", "c03_03"],
        player: r(0, 3.0),
        boss: b(1.5, 0.4, "idle", -0.5),
        camera: cam([3.2, 1.7, 3.6], [2.6, 1.6, 2.4], [0.7, 1.25, 1.2]),
      },
      {
        id: "C03-3",
        lines: ["c03_04"],
        player: r(0, 3.0),
        boss: b(1.5, 0.4, "idle", -0.5),
        camera: cam([2.15, 1.65, 0.75], [2.0, 1.62, 0.55], [1.5, 1.55, 0.4], [1.5, 1.55, 0.4], 38, 36),
      },
      {
        id: "C03-4",
        lines: ["c03_05"],
        player: r(0, 3.0),
        boss: b(1.5, 0.4, "guard", -0.5),
        camera: cam([2.6, 1.6, 1.2], [2.3, 1.5, 0.9], [1.4, 1.3, 0.4], [1.4, 1.3, 0.4], 46, 44),
      },
    ],
  },
  {
    id: "C04",
    shots: [
      {
        id: "C04-1",
        lines: ["c04_01"],
        player: r(0, 1.2),
        boss: b(0, -1.0, "finished"),
        camera: cam([1.8, 1.4, 1.6], [1.4, 1.25, 1.2], [0, 0.95, -0.6], [0, 0.95, -0.6], 46, 44),
      },
      {
        id: "C04-2",
        lines: ["c04_02"],
        player: r(0, 1.2),
        boss: b(0, -1.0, "finished"),
        camera: cam([0.4, 1.4, 2.0], [0.25, 1.35, 1.85], [0, 1.25, 1.2], [0, 1.25, 1.2], 40, 36),
      },
      {
        id: "C04-3",
        lines: ["c04_03", "c04_04"],
        player: r(0, 1.2),
        boss: b(0, -1.0, "finished"),
        camera: cam([0.5, 1.5, 2.4], [0.38, 1.5, 2.2], [0, 1.45, 1.2], [0, 1.45, 1.2], 42, 40),
      },
    ],
  },
  {
    id: "C05",
    shots: [
      {
        id: "C05-1",
        lines: ["c05_01"],
        player: r(0, 4.2),
        boss: b(0, -2.2),
        camera: cam([0.9, 1.75, 6.2], [0.7, 1.6, 4.4], [0, 1.35, -2.2], [0, 1.35, -2.2], 52, 48),
      },
      {
        id: "C05-2",
        lines: ["c05_02", "c05_03"],
        player: r(0, 4.2),
        boss: b(0, -2.2),
        camera: cam([0.5, 1.75, -0.4], [0.4, 1.72, -0.75], [0, 1.7, -2.2], [0, 1.7, -2.2], 42, 38),
      },
      {
        id: "C05-3",
        lines: ["c05_04"],
        player: r(0, 4.2),
        boss: b(0, -2.2),
        camera: cam([0.6, 1.5, 5.0], [0.5, 1.5, 4.6], [0, 1.45, 4.2], [0, 1.45, 4.2], 44, 42),
      },
      {
        id: "C05-4",
        lines: ["c05_05"],
        player: r(0, 4.2),
        boss: b(0, -2.2, "guard"),
        camera: cam([1.8, 1.0, -0.2], [1.4, 1.15, -0.8], [0, 1.6, -2.2], [0, 1.6, -2.2], 50, 52),
      },
    ],
  },
  {
    id: "C06",
    shots: [
      {
        id: "C06-1",
        lines: ["c06_01"],
        player: r(0, 2.2),
        boss: b(0, -1.8, "finished"),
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
    shots: [
      {
        id: "C07-1",
        lines: ["c07_01", "c07_02"],
        player: r(0, 1.6),
        boss: b(0, -1.4, "finished"),
        camera: cam([2.3, 1.3, 1.2], [1.8, 1.2, 0.6], [0, 0.9, -0.8], [0, 0.9, -0.8], 46, 44),
      },
    ],
  },
  {
    id: "C08A",
    shots: [
      {
        id: "C08A-1",
        lines: ["c08a_01", "c08a_02"],
        player: r(0.8, -7.5),
        boss: b(-0.6, -8.0, "idle", Math.PI),
        camera: cam([3.2, 1.6, -4.2], [2.6, 1.75, -3.4], [-1, 2.0, -13], [-1, 2.0, -13], 50, 48),
      },
      {
        id: "C08A-2",
        dur: 4.2,
        player: r(0.8, -11.2),
        hideBoss: true,
        camera: cam([1.5, 1.5, -9.0], [0.6, 1.6, -10.3], [-1.5, 2.2, -14], [-1.5, 2.3, -14], 50, 52),
      },
    ],
  },
  {
    id: "C08B",
    shots: [
      {
        id: "C08B-1",
        lines: ["c08b_01"],
        player: r(0, 1.4),
        boss: b(0, -1.2, "finished"),
        camera: cam([1.8, 1.45, 0.8], [1.5, 1.35, 0.2], [0, 1.1, -1.2], [0, 1.1, -1.2], 46, 44),
      },
      {
        id: "C08B-2",
        lines: ["c08b_02"],
        player: r(0, -10.5),
        hideBoss: true,
        camera: cam([2.2, 1.6, -7.5], [1.2, 1.8, -8.8], [-1.2, 2.1, -14], [-1.2, 2.1, -14], 50, 52),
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
    if (s) out.push(...s.shots);
  }
  return out;
}
