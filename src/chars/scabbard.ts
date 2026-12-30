/** Where the scabbard on the hero's left hip is, in the hip bone's own frame (measured on the model). */
import * as THREE from "three";

export const SAYA_MOUTH = new THREE.Vector3(18.762, 5.42, 7.798);
export const SAYA_DIR = new THREE.Vector3(0.164, -0.307, -0.937).normalize();
/** Seconds to draw or to return the sword. */
export const DRAW_TIME = 0.75;

/** Clips for going about with the sword put away. */
export const CALM: Record<string, string> = { idle: "calm_idle", walk: "calm_walk", run: "calm_run" };

/** Build of the hero as drawn: collarbone length, and how far arms and legs hang out in radians. */
export const SHOULDER_WIDTH = 1.3;
export const ARM_OUT = 0.13;
export const LEG_OUT = 0.04;
