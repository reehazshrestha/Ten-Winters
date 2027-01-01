// Real assets: off-hand continuity, visible mouth morphs, and recorded dialogue driving the right actor.
import assert from 'node:assert/strict';import{launch}from'./gpu.mjs';
const handOnly=process.argv.includes('--hand-only');
const{browser,page,errors}=await launch({width:640,height:480});
try{
 const results=await page.evaluate(async(handOnly)=>{
  const{game:g,dev}=window.__duel,T=await dev.three();g.pause();g.cinematics=false;g.startFight();g.boss.passive=true;g.place(6);
  const out=[],wind=new T.Vector3(),f=g.playerBody.active;
  for(const name of ['run','attack1','attack2','attack3','guard']){
   f.setSheathed(false,true);g.playerBody.play(name,0);f.rig.vel.set(0,0,name==='run'?6:0);
   let prev,maxStep=0,maxGap=0,maxOrientation=0;
   for(let i=0;i<180;i++){
    g.playerBody.step(1/120,wind,i/120);f.beginRender(wind);
    const left=f.bones.get('LeftHand'),right=f.bones.get('RightHand');const q=left.getWorldQuaternion(new T.Quaternion());
    if(i>25){if(prev)maxStep=Math.max(maxStep,prev.angleTo(q));
     if(f.gripWeight>.95){const goal=new T.Vector3(0,-.095,0).applyMatrix4(f.swordSocket.matrixWorld);const palm=f.gripPalm.clone().applyQuaternion(q).add(left.getWorldPosition(new T.Vector3()));maxGap=Math.max(maxGap,goal.distanceTo(palm));const wanted=f.swordSocket.getWorldQuaternion(new T.Quaternion()).multiply(f.gripRotation);maxOrientation=Math.max(maxOrientation,q.angleTo(wanted));}}
    prev=q;f.endRender();
   }
   out.push({name:`${name}: off-hand has no frame flip and remains at the grip`,ok:maxStep<1&&maxGap<.14&&maxOrientation<1&&(name!=='run'||f.gripWeight<.01),maxStep,maxGap,maxOrientation});
  }
  for(const id of (handOnly ? [] : ['player','jinpachi','kagemaru','masatora'])){
   if(id!=='player')g.dressBoss({id});const body=(id==='player'?g.playerBody:g.bossBody).active;
   body.scrub('idle',0);body.rig.root.updateMatrixWorld(true);
   let count=0,maxMove=0;
   body.rig.root.traverse(mesh=>{
    if(!mesh.isSkinnedMesh||!mesh.userData.speechMouth)return;
    count+=mesh.userData.speechMouth.vertices;const index=mesh.morphTargetDictionary.speechOpen,attribute=mesh.geometry.morphAttributes.position[index];
    let vertex=0,best=0;for(let i=0;i<attribute.count;i++){const length=new T.Vector3().fromBufferAttribute(attribute,i).lengthSq();if(length>best){best=length;vertex=i;}}
    mesh.skeleton.update();body.setMouth(0);const closed=mesh.getVertexPosition(vertex,new T.Vector3());body.setMouth(1);const opened=mesh.getVertexPosition(vertex,new T.Vector3());maxMove=Math.max(maxMove,closed.distanceTo(opened));body.setMouth(0);
   });
   out.push({name:`${id}: speech deforms the supplied face/lower mask`,ok:count>10&&maxMove>.001&&maxMove<.03,count,maxMove});
  }
  return out;
 },handOnly);
 for(const r of results){console.log(`${r.ok?'PASS':'FAIL'} ${r.name} ${JSON.stringify(r)}`);if(!r.ok)process.exitCode=1;}
 if (!handOnly) {
 // Recorded dialogue, real WebAudio clock and the same fixed-step mouth update used by cutscenes.
 await page.evaluate(()=>{const g=window.__duel.game;g.beginCutscene(false);g.audio.start();});
 for(const [id,line,speaker]of [['player','c00_03','ren'],['jinpachi','c01_01','boss'],['kagemaru','c03_01','boss'],['masatora','c05_01','boss']]){
  await page.evaluate(({id,line})=>{const g=window.__duel.game;if(id!=='player')g.dressBoss({id});g.audio.stopLine();g.mouth.ren=g.mouth.boss=0;g.playerBody.setMouth(0);g.bossBody.setMouth(0);g.audio.sayLine(line,()=>{});},{id,line});
  await page.waitForFunction(line=>window.__duel.game.audio.speech()?.id===line,line,{timeout:15000});
  let peak=0,wrong=0;
  for(let i=0;i<18;i++){
   await page.waitForTimeout(70);
   const sample=await page.evaluate(()=>{const g=window.__duel.game;g.fixed(1/60);return{ren:g.mouth.ren,boss:g.mouth.boss};});
   peak=Math.max(peak,sample[speaker]);wrong=Math.max(wrong,sample[speaker==='ren'?'boss':'ren']);
  }
  const ok=peak>.08&&wrong<.01;console.log(`${ok?'PASS':'FAIL'} ${id}: recorded cutscene dialogue drives only its speaker ${JSON.stringify({peak,wrong})}`);if(!ok)process.exitCode=1;
 }
 }
 if(errors.length){console.error(errors.join('\n'));process.exitCode=1;}
}finally{await browser.close();}
