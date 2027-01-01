/** Dark fitted underlayers close scan openings without stretching armour across limb seams. */
import * as THREE from 'three';
export function addLining(root:THREE.Object3D,bones:Map<string,THREE.Bone>):void{
 root.updateMatrixWorld(true);
 const cloth=new THREE.MeshBasicMaterial({color:0x0b0c0f});
 const ahead=new THREE.Vector3(0,0,1).applyQuaternion(root.getWorldQuaternion(new THREE.Quaternion()));
 const add=(from:string,to:string,radius:number,width=1,forward=0)=>{
  const bone=bones.get(from),end=bones.get(to);if(!bone||!end)return;
  const a=bone.getWorldPosition(new THREE.Vector3()),b=end.getWorldPosition(new THREE.Vector3()),length=a.distanceTo(b);a.addScaledVector(ahead,forward);b.addScaledVector(ahead,forward);if(length<.015)return;
  const r=Math.min(radius,length*.4),geometry=new THREE.CapsuleGeometry(r,Math.max(.001,length-r*2),4,10);
  const matrix=new THREE.Matrix4().compose(a.clone().lerp(b,.5),new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),b.clone().sub(a).normalize()),new THREE.Vector3(width,1,1));
  geometry.applyMatrix4(bone.matrixWorld.clone().invert().multiply(matrix));
  const mesh=new THREE.Mesh(geometry,cloth);mesh.name=`lining_${from}`;mesh.castShadow=true;mesh.frustumCulled=false;bone.add(mesh);
 };
 add('Hips','Spine2',.06,1.4,.04); // set forward: the back plates are shallow
 for(const side of ['Left','Right']){
  add(side+'Arm',side+'ForeArm',.036);add(side+'ForeArm',side+'Hand',.027);
  add(side+'Hand',side+'HandMiddle2',.018,1.1);
  add(side+'UpLeg',side+'Leg',.052);add(side+'Leg',side+'Foot',.036);
 }
}
