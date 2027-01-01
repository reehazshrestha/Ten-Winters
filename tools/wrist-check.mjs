// Verify the actual TypeScript wrist limiter without a renderer or a synthetic copy of its math.
import assert from 'node:assert/strict';
import * as T from 'three';
import { findWrists, easeWrists } from '../src/chars/wrists.ts';
let tested=0;
for(const roll of [-2.8,-1.4,.8,2.8])for(const bend of [0,.2,.5]){
 const fore=new T.Bone(),hand=new T.Bone();fore.add(hand);hand.position.set(.1,.9,0);
 const axis=hand.position.clone().normalize(), cross=new T.Vector3(0,0,1).cross(axis).normalize();
 hand.quaternion.setFromAxisAngle(cross,.08);
 const rest=hand.quaternion.clone();const wrists=findWrists(new Map([['RightForeArm',fore],['RightHand',hand]]));
 fore.quaternion.setFromAxisAngle(new T.Vector3(0,0,1),.4);
 hand.quaternion.copy(new T.Quaternion().setFromAxisAngle(axis,roll)).multiply(new T.Quaternion().setFromAxisAngle(cross,bend)).multiply(rest);
 fore.updateMatrixWorld(true);const before=hand.getWorldQuaternion(new T.Quaternion());
 easeWrists(wrists);const after=hand.getWorldQuaternion(new T.Quaternion());
 assert(before.angleTo(after)<1e-6,`roll ${roll}, bend ${bend}: world hand rotated ${before.angleTo(after)}`);
 const qHand=hand.quaternion.clone(),qFore=fore.quaternion.clone();easeWrists(wrists);
 assert(qHand.angleTo(hand.quaternion)<1e-6&&qFore.angleTo(fore.quaternion)<1e-6,'limiter is not idempotent');
 tested++;
}
console.log(`PASS ${tested} wrist roll/bend combinations preserve world hand orientation and are idempotent`);
{
 const fore=new T.Bone(),twist=new T.Bone(),hand=new T.Bone();fore.add(twist);twist.add(hand);hand.position.set(0,1,0);
 const wrists=findWrists(new Map([['RightForeArm',fore],['RightForeArmTwist3',twist],['RightHand',hand]]));
 assert.equal(wrists[0].fore,twist,'distal twist control must receive wrist roll');
 hand.quaternion.setFromAxisAngle(new T.Vector3(0,1,0),1.2).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),1));
 easeWrists(wrists);
 const q=hand.quaternion.clone(),roll=new T.Quaternion(0,q.y,0,q.w).normalize(),swing=roll.clone().invert().multiply(q);
 assert(2*Math.acos(Math.min(1,Math.abs(swing.w)))<=T.MathUtils.degToRad(32)+1e-6);
 assert(2*Math.acos(Math.min(1,Math.abs(roll.w)))<=T.MathUtils.degToRad(35)+1e-6);
 assert(fore.quaternion.angleTo(new T.Quaternion())<1e-6,'wrist limiter must not twist the elbow bone');
 console.log('PASS bend/roll limits use the distal control without rotating the elbow');
}
