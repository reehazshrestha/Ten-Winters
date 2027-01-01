import assert from 'node:assert/strict';
import {launch} from './gpu.mjs';import sharp from 'sharp';
const{browser,page,errors}=await launch({width:800,height:600});
try{
 await page.evaluate(()=>{const g=window.__duel.game;g.pause();g.startFight();g.place(6);g.boss.passive=true;});
 for(const preset of ['low','medium','high','ultra','low','high']){
  const report=await page.evaluate(async preset=>{
   const{game:g,dev}=window.__duel,{PRESETS}=await import('/src/ui/settings.ts'),T=await dev.three();
   g.applySettings({preset,...PRESETS[preset],brightness:1,shake:0,sensitivity:1,master:0,music:0,effects:0,showFps:false,timeOfDay:'day',weather:'clear'});
   const f=g.playerBody.active;f.setSheathed(true,true);f.scrub('calm_idle',0);g.bossBody.setVisible(false);const c=f.rig.chestW.clone();g.cam.override={pos:c.clone().add(new T.Vector3(.5,.1,-2.6)),look:c};g.cam.pos.copy(g.cam.override.pos);g.cam.look.copy(c);
   g.frame(1/60,true);const post=g.renderer.domElement.toDataURL('image/png');g.renderer.render(g.scene,g.camera);const raw=g.renderer.domElement.toDataURL('image/png');
   return{preset,post,raw,lost:g.renderer.getContext().isContextLost(),size:g.renderSize,passes:g.post.composer.passes.map(p=>({type:p.constructor.name,enabled:p.enabled,screen:p.renderToScreen}))};
  },preset);
  const values={};for(const k of ['raw','post']){const buffer=Buffer.from(report[k].split(',')[1],'base64'),stats=await sharp(buffer).stats();values[k]=stats.channels.map(c=>({mean:c.mean,sd:c.stdev}));await sharp(buffer).toFile(`shots/game-review/preset_${preset}_${k}.png`);delete report[k];}
  console.log(JSON.stringify({...report,values}));

  assert(!report.lost,'GPU context lost');
  assert(values.post.some(c=>c.sd>8),`${preset}: blank postprocessed frame`);
 }
 assert.equal(errors.length,0,errors.join('\n'));console.log('PASS all six rendered preset transitions');
}finally{await browser.close();}
