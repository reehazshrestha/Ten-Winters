/**
 * Per-clip vertical lift (metres) to keep bulky armour out of the ground in downed / rolling clips.
 * Each row samples the lowest skinned vertex at equal clip-time steps (folded so about 3 cm of
 * boot sink stays as authored); the skinned character adds it to the model's height offset.
 */
export const GROUND_LIFT: Record<string, number[]> = {
  death: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.123, 0.265, 0.267, 0.229, 0.133, 0.076, 0.058, 0.069, 0.102, 0.149, 0.175, 0.19, 0.195, 0.201, 0.207],
  get_up: [0.146, 0.145, 0.143, 0.143, 0.144, 0.143, 0.141, 0.141, 0.141, 0.133, 0.13, 0.126, 0.139, 0.156, 0.152, 0.164, 0.163, 0.117, 0.02, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  thrown: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.019, 0.155, 0.237, 0.243, 0.215, 0.163, 0.086, 0.044, 0.044, 0.055, 0.061, 0.079, 0.1, 0.094, 0.096, 0.103, 0.105, 0.106, 0.106, 0.104, 0.103],
  death_forward: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.022, 0.011, 0.001, 0.003, 0, 0, 0, 0, 0, 0.014, 0.046, 0.03, 0.056, 0.083, 0.1, 0.101, 0.116, 0.131, 0.143, 0.145, 0.141, 0.138, 0.137],
  roll: [0, 0, 0, 0, 0, 0, 0, 0.003, 0.004, 0, 0, 0, 0, 0, 0.018, 0.055, 0.131, 0.038, 0, 0.038, 0.025, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
};

export function groundLift(clip: string, t: number, dur: number): number {
  const c = GROUND_LIFT[clip.replace(/#\d+$/, "")];
  if (!c || !(dur > 0)) return 0;
  const u = Math.max(0, Math.min(1, t / dur)) * (c.length - 1);
  const i = Math.min(c.length - 2, Math.floor(u));
  return c[i] + (c[i + 1] - c[i]) * (u - i);
}
