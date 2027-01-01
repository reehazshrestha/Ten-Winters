// Inspect current character geometry, faces and off-hand poses in the actual game renderer.
import { mkdirSync } from 'node:fs';
import sharp from 'sharp';
import { launch } from './gpu.mjs';
const tag=process.argv[2]??'review';mkdirSync('shots',{recursive:true});
const {browser,page,errors}=await launch({width:800,height:800});
try{
 await page.goto((process.env.DUEL_URL??'http://127.0.0.1:5412/')+'?debug=anim&res=1');
 await page.waitForFunction(()=>window.__duel?.ready&&window.__duel.anim,null,{timeout:120000});
 await page.addStyleTag({content:'body>*:not(canvas){display:none!important}'});
 for(const id of ['player','jinpachi','kagemaru','masatora']){
  const images=[];
  for(const [clip,time]of [['idle',.25],['attack1',.3],['attack1',.55]]){
   const report=await page.evaluate(async({id,clip,time})=>{
    const {game:g,anim,dev}=window.__duel;const T=await dev.three();
    g.pause();const who=id==='player'?'player':'boss';if(who==='boss')g.dressBoss({id});
    g.playerBody.setVisible(who==='player');g.bossBody.setVisible(who==='boss');
    const f=(who==='player'?g.playerBody:g.bossBody).active;
    f.setSheathed?.(false,true);anim.view(1.6,.8,.15);anim.scrub(who,clip,time);
    const b=n=>f.bones.get(n)?.getWorldPosition(new T.Vector3()).toArray();
    return {id,clip,time,head:b('Head'),hand:b('LeftHand'),fore:b('LeftForeArm'),bodyKind:f.kind};
   },{id,clip,time});console.log(JSON.stringify(report));
   images.push(await sharp(await page.screenshot()).resize(400,400).toBuffer());
  }
  await sharp({create:{width:1200,height:400,channels:3,background:'#111'}}).composite(images.map((input,i)=>({input,left:i*400,top:0}))).png().toFile(`shots/character_${tag}_${id}.png`);
  await page.evaluate(async id=>{
   const {game:g,anim,dev}=window.__duel,T=await dev.three();
   const who=id==='player'?'player':'boss';anim.scrub(who,'idle',0);
   const f=(who==='player'?g.playerBody:g.bossBody).active;
   const h=f.rig.headW.clone();const forward=new T.Vector3(Math.sin(f.rig.yaw),0,Math.cos(f.rig.yaw));
   g.cam.override={pos:h.clone().addScaledVector(forward,.65).add(new T.Vector3(.1,0,0)),look:h.clone().add(new T.Vector3(0,-.025,0))};g.frame(1/60,true);
  },id);
  await page.screenshot({path:`shots/face_${tag}_${id}.png`});
  const mouth=await page.evaluate(id=>{const g=window.__duel.game;const f=(id==='player'?g.playerBody:g.bossBody).active;f.setMouth?.(1);g.frame(1/60,true);const found=[];f.rig.root.traverse(o=>{if(o.userData.speechMouth)found.push(o.userData.speechMouth);});return found;},id);
  console.log('mouth',id,JSON.stringify(mouth));
  await page.screenshot({path:`shots/face_${tag}_${id}_open.png`});
  await page.evaluate(id=>(id==='player'?window.__duel.game.playerBody:window.__duel.game.bossBody).setMouth(0),id);
 }
 if(errors.length)console.log(errors.join('\n'));
}finally{await browser.close();}
