// Live motion over complete cycles and real dialogue-shot staging.
import assert from 'node:assert/strict';import{launch}from'./gpu.mjs';
const{browser,page,errors}=await launch({width:800,height:600});
try{
 const reports=await page.evaluate(async()=>{
  const{game:g,dev}=window.__duel,T=await dev.three();g.pause();g.startFight();g.boss.passive=true;g.place(6);
  const out=[],wind=new T.Vector3();
  function measure(body,frames=480){
   const f=body.active;let prevQ,prevP,olderP,firstQ,minY=Infinity,maxY=-Infinity,headStep=0,handStep=0,headAngle=0,headAcceleration=0;
   for(let i=0;i<frames+60;i++){
    body.step(1/120,wind,i/120);body.beginRender(wind);f.rig.root.updateMatrixWorld(true);
    const q=f.bones.get('Head').getWorldQuaternion(new T.Quaternion()),h=['LeftHand','RightHand'].map(n=>f.bones.get(n).getWorldQuaternion(new T.Quaternion())),p=f.bones.get('Head').getWorldPosition(new T.Vector3());
    if(i>=60){firstQ??=q.clone();headAngle=Math.max(headAngle,firstQ.angleTo(q));minY=Math.min(minY,p.y);maxY=Math.max(maxY,p.y);if(prevQ){headStep=Math.max(headStep,prevQ.head.angleTo(q));handStep=Math.max(handStep,...h.map((q,i)=>prevQ.hand[i].angleTo(q)));}if(olderP)headAcceleration=Math.max(headAcceleration,p.clone().add(olderP).addScaledVector(prevP,-2).length());}
    prevQ={head:q,hand:h};olderP=prevP;prevP=p;body.endRender();
   }
   return{headAngle,headStep,handStep,headRange:maxY-minY,headAcceleration,clip:f.clipName,action:f.cur?.getClip().name,grip:f.gripWeight};
  }
  for(const name of ['walk','run']){g.endCutscene();const f=g.playerBody.active;f.setSheathed(true,true);g.playerBody.play(name==='walk'?'idle':'run',0);f.rig.vel.set(0,0,name==='walk'?1.2:6);out.push({name,...measure(g.playerBody)});}
  g.beginCutscene(false);
  for(const id of ['player','jinpachi','kagemaru','masatora']){if(id!=='player')g.dressBoss({id});const body=id==='player'?g.playerBody:g.bossBody;body.setSheathed(false,true);body.play('idle',0);body.rig.vel.set(0,0,0);out.push({name:'dialogue '+id,...measure(body,360)});}
  g.playerBody.play('guard',0);g.playerBody.rig.vel.set(0,0,0);out.push({name:'cinematic guard',...measure(g.playerBody,360)});
  const{SCENES}=await import('/src/story/shots.ts');
  for(const shot of SCENES.get('C01').shots.slice(0,2)){g.stageCutsceneShot(shot,4);for(let i=0;i<60;i++)g.fixed(1/120);out.push({name:shot.id+' player',...measure(g.playerBody,240)});out.push({name:shot.id+' boss',...measure(g.bossBody,240)});}
  g.endCutscene();g.playerBody.play('idle',0);g.playerBody.rig.vel.set(0,0,0);for(let i=0;i<60;i++)g.playerBody.step(1/120,wind,i/120);out.push({name:'exit dialogue',clip:g.playerBody.clipName,cinematic:g.playerBody.active.cinematic,action:g.playerBody.active.cur?.getClip().name});return out;
 });
 for(const r of reports){
  if(r.name==='run'){assert(r.headAngle<.04,JSON.stringify(r));assert(r.headRange<.04,JSON.stringify(r));assert(r.headAcceleration<.003,JSON.stringify(r));assert(r.handStep<.15,JSON.stringify(r));}
  if(r.name.startsWith('dialogue ')){assert(r.headAngle<.015,JSON.stringify(r));assert(r.headRange<.01,JSON.stringify(r));assert(r.handStep<.04,JSON.stringify(r));assert(r.grip===0,JSON.stringify(r));assert(r.action==='idle__cinematic',JSON.stringify(r));}
  if(r.name==='cinematic guard')assert(r.handStep<.12&&r.headStep<.03,JSON.stringify(r));
  if(r.name==='exit dialogue')assert(!r.cinematic&&!r.action.includes('__cinematic'),JSON.stringify(r));console.log('PASS',JSON.stringify(r));
 }
 assert.equal(errors.length,0,errors.join('\n'));
}finally{await browser.close();}
