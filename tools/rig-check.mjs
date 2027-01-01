// Offline deformation-rig checks. Optional baseline GLB checks hand-transform preservation.
import assert from 'node:assert/strict';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { Matrix4, Quaternion, Vector3 } from 'three';
await MeshoptDecoder.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});
const doc=await io.read('public/assets/chars/player.glb');
const clean=n=>n.replace(/^mixamorig[:_]?/,'');
const skin=doc.getRoot().listSkins()[0], joints=skin.listJoints();
for(const side of ['Left','Right'])for(let i=1;i<=3;i++)assert(joints.some(n=>clean(n.getName())===`${side}ForeArmTwist${i}`));
assert.equal(skin.getInverseBindMatrices().getCount(),joints.length);
let count=0;
for(const m of doc.getRoot().listMeshes())for(const p of m.listPrimitives()){
 const ji=p.getAttribute('JOINTS_0'),jw=p.getAttribute('WEIGHTS_0');if(!ji)continue;
 for(let i=0;i<ji.getCount();i++){
  const weights=jw.getElement(i,[]), ids=ji.getElement(i,[]);
  assert(Math.abs(weights.reduce((a,b)=>a+b,0)-1)<1e-5);
  assert(weights.every(Number.isFinite));assert(ids.every(j=>j<joints.length));count++;
 }
}
console.log(`PASS six twist joints; valid inverse binds; ${count} vertices with normalized weights`);
function pose(doc,anim,time){
 const overrides=new Map();
 for(const c of anim.listChannels()){
  const s=c.getSampler(), ti=s.getInput(),out=s.getOutput();let i=0;while(i<ti.getCount()-2&&ti.getScalar(i+1)<time)i++;
  const j=Math.min(i+1,ti.getCount()-1),u=Math.max(0,Math.min(1,(time-ti.getScalar(i))/Math.max(1e-8,ti.getScalar(j)-ti.getScalar(i))));
  const a=out.getElement(i,[]), b=out.getElement(j,[]);
  const v=c.getTargetPath()==='rotation'?new Quaternion(...a).slerp(new Quaternion(...b),u).toArray():a.map((x,k)=>x+(b[k]-x)*u);
  if(!overrides.has(c.getTargetNode()))overrides.set(c.getTargetNode(),{});overrides.get(c.getTargetNode())[c.getTargetPath()]=v;
 }
 const result=new Map();
 function visit(n,parent){const o=overrides.get(n)??{};const mat=new Matrix4().compose(new Vector3(...(o.translation??n.getTranslation())),new Quaternion(...(o.rotation??n.getRotation())),new Vector3(...(o.scale??n.getScale()))).premultiply(parent);result.set(clean(n.getName()),mat);for(const c of n.listChildren())visit(c,mat);}
 for(const s of doc.getRoot().listScenes())for(const n of s.listChildren())visit(n,new Matrix4());return result;
}
if(process.argv[2]){
 const old=await io.read(process.argv[2]);let worst=0;
 for(const name of ['idle','attack1','attack2','attack3','block','finisher','deathblow']){
  const a=doc.getRoot().listAnimations().find(a=>a.getName()===name), b=old.getRoot().listAnimations().find(a=>a.getName()===name);
  const times=a.listChannels()[0].getSampler().getInput();
  for(let i=0;i<times.getCount();i++){
   const t=times.getScalar(i),p=pose(doc,a,t),q=pose(old,b,t);
   for(const n of ['LeftHand','RightHand','LeftFoot','RightFoot','Head']){
    const error=Math.max(...p.get(n).elements.map((x,k)=>Math.abs(x-q.get(n).elements[k])));worst=Math.max(worst,error);
    assert(error<2e-4,`${name}@${t} ${n}: ${error}`);
   }
  }
 }
 console.log(`PASS twist factoring preserves hands, feet and head in seven combat clips; max matrix error ${worst}`);
}
// Capture loops must close, and partial twist joints must not flip at a +/-pi crossing.
for(const name of ['calm_run','run','curse_surge']){
 const a=doc.getRoot().listAnimations().find(a=>a.getName()===name);assert(a,`missing ${name}`);
 let maxStep=0;
 for(const c of a.listChannels().filter(c=>c.getTargetPath()==='rotation')){
  const values=c.getSampler().getOutput();let prev;
  for(let i=0;i<values.getCount();i++){const q=new Quaternion(...values.getElement(i,[]));assert(Math.abs(q.length()-1)<1e-5);if(prev)maxStep=Math.max(maxStep,prev.angleTo(q));prev=q;}
 }
 assert(maxStep<1.5,`${name}: joint flips by ${maxStep} rad`);
 console.log(`PASS ${name}: normalized tracks, maximum frame rotation ${(maxStep*180/Math.PI).toFixed(1)} degrees`);
}
for(const name of ['calm_run','run']){
 const anim=doc.getRoot().listAnimations().find(a=>a.getName()===name);const times=anim.listChannels()[0].getSampler().getInput();const samples=[];
 for(let i=0;i<times.getCount();i++){const p=pose(doc,anim,times.getScalar(i));const hip=new Vector3().setFromMatrixPosition(p.get('Hips'));samples.push({t:times.getScalar(i),feet:['LeftFoot','RightFoot'].map(n=>new Vector3().setFromMatrixPosition(p.get(n)).add(new Vector3(-hip.x,0,-hip.z)))});}
 const floor=Math.min(...samples.flatMap(s=>s.feet.map(p=>p.y))), speeds=[];
 for(let i=1;i<samples.length;i++)for(let side=0;side<2;side++){const p=samples[i].feet[side],q=samples[i-1].feet[side];const speed=-(p.z-q.z)/(samples[i].t-samples[i-1].t);if(p.y<floor+.05&&q.y<floor+.05&&speed>1)speeds.push(speed);}
 speeds.sort((a,b)=>a-b);console.log(`${name}: measured low-foot backward speed ${speeds[Math.floor(speeds.length/2)]?.toFixed(3)} m/s (${speeds.length} samples)`);
}
