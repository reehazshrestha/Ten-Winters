import assert from 'node:assert/strict';
import {launch} from './gpu.mjs';
import sharp from 'sharp';
const {browser,page,errors}=await launch({width:960,height:720});
try{
 await page.waitForFunction(()=>window.__duel.anim);
 if(!process.argv.includes('--poses-only')){
 const result=await page.evaluate(async()=>{
  const {game:g,dev}=window.__duel,T=await dev.three(),{PRESETS}=await import('/src/ui/settings.ts');g.pause();g.startFight();g.boss.passive=true;
  const f=g.playerBody.active,wind=new T.Vector3(),reports=[];
  for(const name of ['idle','walk','run']){
   f.setSheathed(true,true);f.play(name,0);f.rig.vel.set(0,0,name==='walk'?1.2:name==='run'?5:0);
   let toeYaw=0,width=0,roll=0,step=0,previous;
   for(let i=0;i<150;i++){
    f.step(1/120,wind,i/120);f.beginRender(wind);f.rig.root.updateMatrixWorld(true);
    const point=n=>f.bones.get(n).getWorldPosition(new T.Vector3()).applyMatrix4(f.rig.root.matrixWorld.clone().invert());
    const left=point('LeftFoot'),right=point('RightFoot');width=Math.max(width,Math.abs(left.x-right.x));
    for(const side of ['Left','Right']){const d=point(side+'ToeBase').sub(point(side+'Foot'));toeYaw=Math.max(toeYaw,Math.abs(Math.atan2(d.x,d.z)));}
    for(const side of ['Left','Right'])for(let k=1;k<=3;k++)roll=Math.max(roll,f.bones.get(side+'ForeArmTwist'+k).quaternion.angleTo(new T.Quaternion()));
    const q=f.bones.get('LeftHand').getWorldQuaternion(new T.Quaternion());if(previous&&i>5)step=Math.max(step,q.angleTo(previous));previous=q;f.endRender();
   }
   reports.push({name,width,toeYaw,roll,step});
  }
  const settings=name=>({preset:name,...PRESETS[name],brightness:1,shake:1,sensitivity:1,master:0,music:0,effects:0,showFps:false,timeOfDay:'day',weather:'clear'});
  const details=[];
  for(const preset of ['low','medium','high','ultra','low']){
   g.applySettings(settings(preset));let maximum=0,aniso=0,count=0;
   f.model.traverse(o=>{if(o.isMesh)for(const m of [o.material].flat())for(const k of ['map','normalMap','roughnessMap','metalnessMap'])if(m[k]){maximum=Math.max(maximum,m[k].image.width,m[k].image.height);aniso=Math.max(aniso,m[k].anisotropy);count++;}});
   details.push({preset,maximum,aniso,count});
  }
  g.applySettings(settings('high'));g.ratio=.55;g.renderer.setPixelRatio(.55);g.beginCutscene(false);g.frame(1/60,true);const cinematic=g.renderer.getPixelRatio();g.cutsceneOn=false;g.frame(1/60,true);const gameplay=g.renderer.getPixelRatio();
  return{reports,details,cinematic,gameplay,lining:f.model.parent.getObjectsByProperty('isMesh',true).filter(o=>o.name.startsWith('lining_')).length};
 });
 for(const r of result.reports){assert(r.step<.5,JSON.stringify(r));assert(r.toeYaw<.18,JSON.stringify(r));assert(r.width<.34,JSON.stringify(r));assert(r.roll<1.05,JSON.stringify(r));console.log('PASS commander',JSON.stringify(r));}
 const expected=[1024,2048,4096,8192,1024];for(const[i,d]of result.details.entries()){assert.equal(d.maximum,expected[i]);assert(d.count>0);console.log('PASS texture preset',JSON.stringify(d));}
 assert(result.cinematic>=1&&result.gameplay===.55,JSON.stringify(result));assert(result.lining>=9);console.log('PASS cinematic resolution restores gameplay scale',result.cinematic,result.gameplay,'lining pieces',result.lining);
 }
 await page.evaluate(()=>{const g=window.__duel.game;g.pause();g.startFight();g.boss.passive=true;g.place(6);});
 // Inspect front and side views across a complete walking/running cycle, including underlayers.
 for(const name of ['idle','walk','run']){
  const images=[];
  for(let i=0;i<8;i++){
   const pose=await page.evaluate(async({name,i})=>{
    const{game:g,anim}=window.__duel;g.pause();g.cutsceneOn=false;g.playerBody.setVisible(true);g.bossBody.setVisible(false);g.playerBody.setSheathed(true,true);
    anim.view(i>=4?.1:2.8,i>=4?2.8:.1,.05);anim.scrub('player',name==='idle'?'calm_idle':name==='walk'?'calm_walk':'calm_run',i*(name==='walk'?1.08:name==='run'?.533:4)/8);
    g.cam.pos.copy(g.cam.override.pos);g.cam.look.copy(g.cam.override.look);g.frame(1/60,true);
    return{chest:g.playerBody.rig.chestW.toArray(),camera:g.camera.position.toArray(),image:g.renderer.domElement.toDataURL('image/png')};
   },{name,i});
   if(i===0)console.log('POSE',name,JSON.stringify({chest:pose.chest,camera:pose.camera}));
   const pixels=Buffer.from(pose.image.split(',')[1],'base64');
   const stats=await sharp(pixels).stats();assert(stats.channels.some(c=>c.stdev>8),'Rendered pose is blank');
   images.push(await sharp(pixels).resize(320,240).toBuffer());
  }
  await sharp({create:{width:1280,height:480,channels:3,background:'#111'}}).composite(images.map((input,i)=>({input,left:i%4*320,top:Math.floor(i/4)*240}))).png().toFile(`shots/game-review/commander_${name}.png`);
 }
 if(errors.length)throw new Error(errors.join('\n'));
}finally{await browser.close();}
