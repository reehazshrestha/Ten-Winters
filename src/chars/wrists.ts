/**
 * Keeps a hero's wrists within what a wrist can do. The borrowed sword captures, carried onto a
 * different body, can fold a hand right back or roll it a half turn against the forearm. Roll past
 * the limit goes into the forearm instead (the hand and sword stay where they were); bend past the
 * limit is simply cut, and the sword comes with the hand. Safe to apply to an already eased pose.
 */
import * as THREE from "three";

const BEND = THREE.MathUtils.degToRad(32);
const ROLL = THREE.MathUtils.degToRad(35);

interface Wrist {
  hand: THREE.Bone;
  fore: THREE.Bone;
  rest: THREE.Quaternion;
  /** The forearm's own long axis, in its frame (also the hand's parent frame). */
  axis: THREE.Vector3;
}

const _delta = new THREE.Quaternion();
const _twist = new THREE.Quaternion();
const _swing = new THREE.Quaternion();
const _move = new THREE.Quaternion();
const _one = new THREE.Quaternion();

/** Call with the skeleton still in its bind pose. */
export function findWrists(bones: Map<string, THREE.Bone>): Wrist[] {
  return ["Right", "Left"].flatMap((side) => {
    const hand = bones.get(`${side}Hand`);
    const fore = bones.get(`${side}ForeArm`);
    if (!hand || !fore) return [];
    return [{ hand, fore, rest: hand.quaternion.clone(), axis: hand.position.clone().normalize() }];
  });
}

export function easeWrists(wrists: Wrist[]): void {
  for (const { hand, fore, rest, axis } of wrists) {
    // Rotation away from rest, seen from the forearm: swing * twist (twist about the forearm).
    _delta.copy(hand.quaternion).multiply(_move.copy(rest).invert());
    if (_delta.w < 0) _delta.set(-_delta.x, -_delta.y, -_delta.z, -_delta.w);
    const along = _delta.x * axis.x + _delta.y * axis.y + _delta.z * axis.z;
    _twist.set(axis.x * along, axis.y * along, axis.z * along, _delta.w).normalize();
    _swing.copy(_delta).multiply(_move.copy(_twist).invert());
    const roll = 2 * Math.atan2(along, _delta.w);
    const kept = THREE.MathUtils.clamp(roll, -ROLL, ROLL);
    const bend = 2 * Math.acos(Math.min(1, Math.abs(_swing.w)));
    if (kept === roll && bend <= BEND) continue;
    if (bend > BEND) _swing.slerpQuaternions(_one, _swing, BEND / bend);
    fore.quaternion.multiply(_move.setFromAxisAngle(axis, roll - kept));
    hand.quaternion.copy(_swing).multiply(_twist.setFromAxisAngle(axis, kept)).multiply(rest);
    fore.updateMatrixWorld(true);
  }
}
