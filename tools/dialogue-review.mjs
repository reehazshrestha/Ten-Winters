import{launch}from'./gpu.mjs';import sharp from'sharp';import assert from'node:assert/strict';
const{browser,page,errors}=await launch({width:960,height:720});
try{
 await page.evaluate(()=>{const g=window.__duel.game;g.pause();g.startFight();g.beginCutscene(false);});
 const images=[];
 for(const which of [0,3]){
  await page.evaluate(async which=>{const{SCENES}=await import('/src/story/shots.ts'),g=window.__duel.game;g.stageCutsceneShot(SCENES.get('C01').shots[which],3);},which);
  let previous=0;
  for(const t of [.2,.45,.75,1.4]){
   const data=await page.evaluate(async({which,t,previous})=>{
    const{SCENES}=await import('/src/story/shots.ts'),g=window.__duel.game,shot=SCENES.get('C01').shots[which];
    for(let at=previous;at<t;at+=1/120){g.moveCutscene(shot,at,3);g.fixed(1/120);g.frame(1/120,true);}
    return g.renderer.domElement.toDataURL('image/png');
   },{which,t,previous});previous=t;
   const pixels=Buffer.from(data.split(',')[1],'base64');assert((await sharp(pixels).stats()).channels.some(c=>c.stdev>8));images.push(await sharp(pixels).resize(400,300).toBuffer());
  }
 }
 await sharp({create:{width:1600,height:600,channels:3,background:'#111'}}).composite(images.map((input,i)=>({input,left:i%4*400,top:Math.floor(i/4)*300}))).png().toFile('shots/game-review/relaxed_cutscene.png');
 console.log('PASS actual C01 dialogue/draw staging rendered at four continuous times each');assert.equal(errors.length,0,errors.join('\n'));
}finally{await browser.close();}
