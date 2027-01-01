// Live-loop keyboard playtest and deterministic contact sheets of the same gameplay states.
// DUEL_URL=http://127.0.0.1:5412/ node tools/body-playtest.mjs before|after
import { mkdirSync } from 'node:fs';
import sharp from 'sharp';
import { launch } from './gpu.mjs';
const tag = process.argv[2] ?? 'review';
mkdirSync('shots', { recursive: true });
const { browser, page, errors } = await launch({ width: 960, height: 720 });
try {
  await page.locator('[data-a="duel"]').click();
  await page.waitForFunction(() => window.__duel.game.state === 'fight', null, { timeout: 45000 });
  // Keep the opponent idle while using the actual live-loop controls.
  await page.evaluate(() => { const g=window.__duel.game;g.boss.passive=true;g.place(6); });
  await page.keyboard.down('w'); await page.keyboard.down('Shift');
  await page.waitForFunction(()=>{const p=window.__duel.game.player;return p.state==='move'&&p.running&&p.vel.length()>4;},null,{timeout:20000});
  console.log('live drawn run', await page.evaluate(()=>({ state:window.__duel.game.player.state, clip:window.__duel.game.playerBody.clipName, speed:window.__duel.game.player.vel.length() })));
  await page.screenshot({path:`shots/body_${tag}_live_run.png`});
  await page.keyboard.up('Shift'); await page.keyboard.up('w');
  await page.waitForTimeout(500);
  await page.keyboard.press('1');
  await page.waitForFunction(()=>window.__duel.game.surgeT>.45,null,{timeout:20000});
  console.log('live skill 1', await page.evaluate(()=>({state:window.__duel.game.player.state,clip:window.__duel.game.playerBody.clipName,uses:window.__duel.game.player.abil.used.curse})));
  await page.screenshot({path:`shots/body_${tag}_live_curse.png`});
  // Enter the real road-travel state, then move with keyboard rather than scrubbing a clip.
  await page.evaluate(()=>{const g=window.__duel.game;g.startExplore(window.__duel.profiles.jinpachi,()=>{},null);});
  await page.keyboard.down('w'); await page.keyboard.down('Shift');
  await page.waitForTimeout(900);
  console.log('live sheathed run', await page.evaluate(()=>({state:window.__duel.game.state,clip:window.__duel.game.playerBody.clipName,speed:window.__duel.game.player.vel.length()})));
  await page.screenshot({path:`shots/body_${tag}_live_sheathed.png`});
  await page.keyboard.up('Shift'); await page.keyboard.up('w');
  await page.evaluate(()=>window.__duel.game.pause());
  // Step gameplay for repeatable front/side views across the entire run/cast, including transitions.
  for (const scenario of ['run', 'curse']) {
    const frames=[];
    await page.evaluate((scenario)=>{
      const g=window.__duel.game;g.startFight();g.boss.passive=true;g.place(6);
      g.player.calm=scenario==='run';g.playerBody.setSheathed(scenario==='run',true);
      for(let i=0;i<60;i++)g.step(1/60);
      if(scenario==='run'){g.input.keys.add('KeyW');g.input.press('dodge');}
      else {g.input.press('ability1');g.input.release('ability1');}
    },scenario);
    for(let i=0;i<8;i++){
      await page.evaluate(({scenario,i})=>{
        const g=window.__duel.game;
        const n=scenario==='run'?10:20;
        for(let k=0;k<n;k++)g.step(1/60);
        const c=g.playerBody.rig.chestW.clone();const y=g.player.yaw;
        const pos=c.clone();pos.x+=Math.sin(y)*2.3+Math.cos(y)*1.8;pos.z+=Math.cos(y)*2.3-Math.sin(y)*1.8;pos.y+=.15;
        g.cam.override={pos,look:c};g.frame(1/60,true);
      },{scenario,i});
      frames.push(await sharp(await page.screenshot()).resize(384,288).toBuffer());
    }
    await sharp({create:{width:1536,height:576,channels:3,background:'#111'}}).composite(frames.map((input,i)=>({input,left:(i%4)*384,top:Math.floor(i/4)*288}))).png().toFile(`shots/body_${tag}_${scenario}_sheet.png`);
    await page.evaluate(()=>{const g=window.__duel.game;g.input.keys.clear();g.input.release('dodge');});
  }
  if(errors.length)console.log(errors.join('\n'));
} finally { await browser.close(); }
