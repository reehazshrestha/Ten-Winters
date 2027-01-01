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
  rollTargets?: { bone: THREE.Bone; fraction: number }[];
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
    // The distal twist control shares the hand frame and owns the distal forearm skin.
    const fore = bones.get(`${side}ForeArmTwist3`) ?? bones.get(`${side}ForeArm`);
    if (!hand || !fore) return [];
    const rollTargets = [1, 2, 3].flatMap(i => { const bone = bones.get(`${side}ForeArmTwist${i}`); return bone ? [{bone, fraction: i / 3}] : []; });
    return [{ hand, fore, rollTargets, rest: hand.quaternion.clone(), axis: hand.position.clone().normalize() }];
  });
}

export function easeWrists(wrists: Wrist[]): void {
  for (const { hand, fore, rest, axis, rollTargets } of wrists) {
    // Rotation away from rest, seen from the forearm: twist * swing (twist about the forearm).
    _delta.copy(hand.quaternion).multiply(_move.copy(rest).invert());
    if (_delta.w < 0) _delta.set(-_delta.x, -_delta.y, -_delta.z, -_delta.w);
    const along = _delta.x * axis.x + _delta.y * axis.y + _delta.z * axis.z;
    _twist.set(axis.x * along, axis.y * along, axis.z * along, _delta.w).normalize();
    // Put axial roll first so moving it into the parent preserves the hand's world pose.
    // swing * twist followed by a parent twist does not commute and turns the blade sideways.
    _swing.copy(_twist).invert().multiply(_delta);
    const roll = 2 * Math.atan2(along, _delta.w);
    const kept = THREE.MathUtils.clamp(roll, -ROLL, ROLL);
    const bend = 2 * Math.acos(Math.min(1, Math.abs(_swing.w)));
    if (kept === roll && bend <= BEND) continue;
    if (bend > BEND) _swing.slerpQuaternions(_one, _swing, BEND / bend);
    for (const target of rollTargets?.length ? rollTargets : [{bone: fore, fraction: 1}]) {
      target.bone.quaternion.multiply(_move.setFromAxisAngle(axis, (roll - kept) * target.fraction));
    }
    hand.quaternion.copy(_twist.setFromAxisAngle(axis, kept)).multiply(_swing).multiply(rest);
    fore.updateMatrixWorld(true);
  }
}
