/** Going about with the sword put away. */
/** Seconds to draw or to return the sword. */
export const DRAW_TIME = 0.75;

/** Clips for going about with the sword put away. */
export const CALM: Record<string, string> = { idle: "calm_idle", walk: "calm_walk", run: "calm_run" };
/** Ground speed of those clips at normal rate, measured at the planted toe, so feet don't skate. */
export const CALM_SPEED = { walkSpeed: 1.2, runSpeed: 4.85 };
