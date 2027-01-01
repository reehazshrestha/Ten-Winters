// Fit relaxed walking and stable sheathed running. The drawn-sword `run` keeps its captured motion.
import {Matrix4,Quaternion,Vector3} from 'three';
export function commanderMotion(doc){
 const clean=n=>n.replace(/^mixamorig[:_]?/i,''),nodes=doc.getRoot().listNodes(),by=new Map(nodes.map(n=>[clean(n.getName()),n])),buffer=doc.getRoot().listBuffers()[0];
 const v=(x=0,y=0,z=0)=>new Vector3(x,y,z),qY=a=>new Quaternion().setFromAxisAngle(v(0,1,0),a),qX=a=>new Quaternion().setFromAxisAngle(v(1,0,0),a);
 const rest=new Map(nodes.map(n=>[n,{r:new Quaternion(...n.getRotation()),t:new Vector3(...n.getTranslation()),s:new Vector3(...n.getScale())}]));
 const fresh=()=>new Map(nodes.map(n=>[n,{r:rest.get(n).r.clone(),t:rest.get(n).t.clone()}]));
 function posed(local){const out=new Map();function visit(n,parent){const p=local.get(n),m=new Matrix4().compose(p.t,p.r,rest.get(n).s).premultiply(parent);out.set(n,{m,q:new Quaternion(),p:new Vector3()});m.decompose(out.get(n).p,out.get(n).q,new Vector3());for(const c of n.listChildren())visit(c,m);}for(const scene of doc.getRoot().listScenes())for(const n of scene.listChildren())visit(n,new Matrix4());return out;}
 const bind=posed(fresh()),at=n=>bind.get(by.get(n)).p.clone(),hip=by.get('Hips');
 function world(local,node,q){const p=posed(local).get(node.getParentNode())?.q??new Quaternion();local.get(node).r.copy(p).invert().multiply(q).normalize();}
 function turn(local,node,delta){world(local,node,delta.clone().multiply(posed(local).get(node).q));}
 function reach(local,names,goal,poleDir){const[a,b,c]=names.map(n=>by.get(n)),p=posed(local),A=p.get(a).p,B=p.get(b).p,C=p.get(c).p,l1=A.distanceTo(B),l2=B.distanceTo(C),u=goal.clone().sub(A),d=Math.min(l1+l2-.002,Math.max(Math.abs(l1-l2)+.002,u.length()));u.normalize();const pole=poleDir.clone().addScaledVector(u,-poleDir.dot(u)).normalize(),x=(l1*l1+d*d-l2*l2)/(2*d),elbow=A.clone().addScaledVector(u,x).addScaledVector(pole,Math.sqrt(Math.max(0,l1*l1-x*x)));turn(local,a,new Quaternion().setFromUnitVectors(B.clone().sub(A).normalize(),elbow.clone().sub(A).normalize()));const p2=posed(local);turn(local,b,new Quaternion().setFromUnitVectors(p2.get(c).p.clone().sub(p2.get(b).p).normalize(),goal.clone().sub(p2.get(b).p).normalize()));}
 const ankle=(at('LeftFoot').y+at('RightFoot').y)/2,half=Math.abs(at('LeftUpLeg').x-at('RightUpLeg').x)/2;
 const toeAligned=side=>{const dir=at(side+'ToeBase').sub(at(side+'Foot'));return qY(-Math.atan2(dir.x,dir.z)).multiply(bind.get(by.get(side+'Foot')).q);};
 function sample(anim,t,local){for(const c of anim.listChannels()){const s=c.getSampler(),input=s.getInput(),a=s.getOutput(),node=c.getTargetNode();let i=0;while(i<input.getCount()-2&&input.getScalar(i+1)<t)i++;const j=Math.min(i+1,input.getCount()-1),u=Math.max(0,Math.min(1,(t-input.getScalar(i))/Math.max(1e-8,input.getScalar(j)-input.getScalar(i))));if(c.getTargetPath()==='rotation')local.get(node).r.fromArray(a.getElement(i,[])).slerp(new Quaternion(...a.getElement(j,[])),u);if(c.getTargetPath()==='translation')local.get(node).t.fromArray(a.getElement(i,[])).lerp(new Vector3(...a.getElement(j,[])),u);}}
 for(const name of ['calm_idle','calm_walk','calm_run']){
  const original=doc.getRoot().listAnimations().find(a=>a.getName()===name);if(!original)continue;
  const running=name.includes('run'),walking=name==='calm_walk',duration=running?Math.max(...original.listSamplers().map(s=>s.getInput().getMax([])[0])):walking?1.08:4,frames=Math.round(duration*60)+1,times=new Float32Array(frames),rots=new Map(nodes.map(n=>[n,new Float32Array(frames*4)])),hips=new Float32Array(frames*3);
  let hipMean=0,phaseC=0,phaseS=0;
  if(running)for(let j=0;j<64;j++){
   const local=fresh();sample(original,j/64*duration,local);const p=posed(local),stride=p.get(by.get('LeftFoot')).p.z-p.get(by.get('RightFoot')).p.z;
   hipMean+=p.get(hip).p.y/64;phaseC+=stride*Math.cos(j/64*Math.PI*2);phaseS+=stride*Math.sin(j/64*Math.PI*2);
  }
  const phaseLength=Math.hypot(phaseC,phaseS)||1;
  for(let i=0;i<frames;i++){
   const u=i/(frames-1),t=u*duration,local=fresh();times[i]=t;
   if(running){sample(original,t,local);for(const side of ['Left','Right'])for(const part of ['Arm','ForeArm','Hand','ForeArmTwist1','ForeArmTwist2','ForeArmTwist3']){const n=by.get(side+part);if(n)local.get(n).r.copy(rest.get(n).r);}}
   else {
    const parent=bind.get(hip.getParentNode())?.m??new Matrix4(),worldHip=bind.get(hip).p.clone();
    worldHip.y-=walking?.055:.012;worldHip.y+=walking?.008*Math.cos(u*Math.PI*4):.002*Math.sin(u*Math.PI*2);
    local.get(hip).t.copy(worldHip.applyMatrix4(parent.clone().invert()));
    for(const [side,sign,phase]of [['Left',1,u%1],['Right',-1,(u+.5)%1]]){
     const stance=.64,span=1.2*duration*stance/2;let z=0,y=0,pitch=0;
     if(walking){if(phase<stance){const k=phase/stance;z=span-2*span*k;y=.025*Math.pow(Math.max(0,(k-.8)/.2),2);pitch=.12*Math.max(0,(k-.8)/.2);}else{const k=(phase-stance)/(1-stance),m=-2*span*(1-stance)/stance;z=(2*k*k*k-3*k*k+1)*-span+(k*k*k-2*k*k+k)*m+(-2*k*k*k+3*k*k)*span+(k*k*k-k*k)*m;y=.025*(1-k)+.075*Math.sin(Math.PI*k);pitch=.12*(1-k)-.12*k;}}
     reach(local,[side+'UpLeg',side+'Leg',side+'Foot'],v(sign*(half+.008),ankle+y,z),v(0,0,1));
     world(local,by.get(side+'Foot'),qY(sign*.025).multiply(qX(pitch)).multiply(toeAligned(side)));
    }
   }
   if(running){
    const captured=posed(local),feet=new Map(['Left','Right'].map(side=>[side,captured.get(by.get(side+'Foot')).p.clone()]));
    const parent=bind.get(hip.getParentNode())?.m??new Matrix4(),position=bind.get(hip).p.clone();
    position.x+=.006*Math.sin(u*Math.PI*2);position.y=hipMean-.008+.012*Math.cos(u*Math.PI*4);
    local.get(hip).t.copy(position.applyMatrix4(parent.clone().invert()));
    world(local,hip,qY(.025*Math.sin(u*Math.PI*2)).multiply(bind.get(hip).q));
    for(const name of ['Spine','Spine1','Spine2','Neck','Head','LeftShoulder','RightShoulder']){const n=by.get(name);if(n)local.get(n).r.copy(rest.get(n).r);}
    world(local,by.get('Spine'),qY(.02*Math.sin(u*Math.PI*2)).multiply(qX(.14)).multiply(bind.get(by.get('Spine')).q));
    world(local,by.get('Neck'),bind.get(by.get('Neck')).q);
    world(local,by.get('Head'),bind.get(by.get('Head')).q);
    for(const side of ['Left','Right'])reach(local,[side+'UpLeg',side+'Leg',side+'Foot'],feet.get(side),v(0,0,1));
   }
   if(running)for(const[side,sign]of [['Left',1],['Right',-1]]){
    const p=posed(local),foot=by.get(side+'Foot'),direction=p.get(by.get(side+'ToeBase')).p.clone().sub(p.get(foot).p);
    const baseline=at(side+'ToeBase').sub(at(side+'Foot')),elevation=d=>Math.atan2(d.y,Math.hypot(d.x,d.z));
    const pitch=Math.max(-.55,Math.min(.55,elevation(direction)-elevation(baseline)));
    world(local,foot,qY(sign*.03).multiply(qX(-pitch)).multiply(toeAligned(side))); 
   }
   if(walking)world(local,by.get('Spine'),qY(.025*Math.cos(u*Math.PI*2)).multiply(bind.get(by.get('Spine')).q));
   // Shoulders remain level. Arm motion comes from one elbow plane, without axial wrist roll.
   const now=posed(local),stride=now.get(by.get('LeftFoot')).p.z-now.get(by.get('RightFoot')).p.z,swing=running?(phaseC*Math.cos(u*Math.PI*2)+phaseS*Math.sin(u*Math.PI*2))/phaseLength:walking?Math.cos(u*Math.PI*2):0;
   for(const[side,sign,k]of [['Left',1,-swing],['Right',-1,swing]]){
    const upper=by.get(side+'Arm'),fore=by.get(side+'ForeArm'),hand=by.get(side+'Hand');
    const drive=(running?.45:walking?.32:0)*k,flex=running?1.3:.30;
    let p=posed(local);
    const upperDirection=v(sign*(running?.18:.22),-Math.cos(drive),Math.sin(drive)).normalize();
    turn(local,upper,new Quaternion().setFromUnitVectors(p.get(fore).p.clone().sub(p.get(upper).p).normalize(),upperDirection));
    p=posed(local);
    const lowerDirection=v(sign*(running?.10:.16),-Math.cos(drive+flex),Math.sin(drive+flex)).normalize();
    turn(local,fore,new Quaternion().setFromUnitVectors(p.get(hand).p.clone().sub(p.get(fore).p).normalize(),lowerDirection));
    // Rest fist follows the forearm; no copied sword-arm roll and no independent wrist target.
    local.get(by.get(side+'Hand')).r.copy(rest.get(by.get(side+'Hand')).r);
   }
   for(const side of ['Left','Right']){
    const fore=by.get(side+'ForeArm'),hand=by.get(side+'Hand'),axis=rest.get(hand).t.clone().normalize(),r=rest.get(fore).r;
    const delta=r.clone().invert().multiply(local.get(fore).r);if(delta.w<0)delta.set(-delta.x,-delta.y,-delta.z,-delta.w);
    const along=delta.x*axis.x+delta.y*axis.y+delta.z*axis.z,twist=new Quaternion(axis.x*along,axis.y*along,axis.z*along,delta.w).normalize();
    // Periodic bounded pronation avoids a +/-pi branch jump in the partial twist controls.
    const roll=.75*Math.sin(2*Math.atan2(along,delta.w));
    local.get(fore).r.copy(r).multiply(delta).multiply(twist.clone().invert()).normalize();
    for(let k=1;k<=3;k++){const helper=by.get(side+'ForeArmTwist'+k);if(helper)local.get(helper).r.setFromAxisAngle(axis,roll*k/3);}
   }
   for(const n of nodes)local.get(n).r.toArray(rots.get(n),i*4);local.get(hip).t.toArray(hips,i*3);
  }
  // Exact loop closure avoids a hitch when an action wraps.
  for(const a of rots.values())a.set(a.subarray(0,4),a.length-4);hips.set(hips.subarray(0,3),hips.length-3);
  original.dispose();const anim=doc.createAnimation(name),input=doc.createAccessor().setType('SCALAR').setArray(times).setBuffer(buffer);
  const add=(n,path,type,array)=>{const output=doc.createAccessor().setType(type).setArray(array).setBuffer(buffer),s=doc.createAnimationSampler().setInput(input).setOutput(output);anim.addSampler(s).addChannel(doc.createAnimationChannel().setTargetNode(n).setTargetPath(path).setSampler(s));};
  for(const n of nodes)if(n.getSkin()===null&&by.get(clean(n.getName()))===n&&(/^(Hips|Spine|Neck|Head|Left|Right)/.test(clean(n.getName()))))add(n,'rotation','VEC4',rots.get(n));add(hip,'translation','VEC3',hips);
  console.log('Commander motion:',name,frames,'frames');
 }
}
if(process.argv[1]?.endsWith('/commander-motion.mjs')){
 const{NodeIO}=await import('@gltf-transform/core'),{ALL_EXTENSIONS}=await import('@gltf-transform/extensions'),{MeshoptDecoder,MeshoptEncoder}=await import('meshoptimizer'),{meshopt,prune,resample}=await import('@gltf-transform/functions');await Promise.all([MeshoptDecoder.ready,MeshoptEncoder.ready]);const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder,'meshopt.encoder':MeshoptEncoder}),doc=await io.read(process.argv[2]);commanderMotion(doc);await doc.transform(prune(),resample({tolerance:1e-5}),meshopt({encoder:MeshoptEncoder,level:'medium'}));await io.write(process.argv[3],doc);
}
