// Close views of each boss in combat clips -> shots/boss_<tag>.png (needs the dev server on 5411).
//   node tools/bosssheet.mjs <tag> [jinpachi|kagemaru|masatora|player ...]
//   env: POSES="block@0.5 attack1@0.45" DIST=1.4 LIGHT=2
import sharp from "sharp";
import { launch } from "./gpu.mjs";
const [tag = "now", ...only] = process.argv.slice(2);
const { browser, page, errors } = await launch({ width: 640, height: 720 });
await page.goto("http://localhost:5411/?debug=anim");
await page.waitForFunction(() => window.__duel?.ready && window.__duel.anim, null, { timeout: 90000 });
await page.waitForTimeout(2000);
await page.addStyleTag({ content: "body>*:not(canvas){display:none!important}" });
const DIST = Number(process.env.DIST ?? 1.9);
const POSES = process.env.POSES ? process.env.POSES.split(" ").map((x) => [x.split("@")[0], Number(x.split("@")[1])]) : [["idle", 0.3], ["walk", 0.4], ["attack1", 0.3], ["attack1", 0.6], ["attack2", 0.5], ["hit", 0.3]];
const rows = [];
for (const id of only.length ? only : ["jinpachi", "kagemaru", "masatora"]) {
  const row = [];
  for (const [clip, t] of POSES) {
    await page.evaluate(([id, clip, t, d]) => {
      const { anim, game } = window.__duel;
      const who = id === "player" ? "player" : "boss";
      if (who === "boss") game.dressBoss({ id });
      game.playerBody.setVisible(who === "player");
      game.bossBody.setVisible(who === "boss");
      if (who === "player") {
        // A scrub does not step the body: put the sword back in his fist by hand.
        const b = game.playerBody.active;
        game.playerBody.setSheathed(false, true);
        b.swordSocket.position.copy(b.sockPos);
        b.swordSocket.quaternion.copy(b.sockQ);
        for (const o of b.swordSocket.children) o.visible = true;
      }
      anim.view(d, d, 0.2);
      anim.scrub(who, clip, t);
    }, [id, clip, t, DIST]);
    await page.waitForTimeout(200);
    row.push(await sharp(await page.screenshot()).resize(400, 450).toBuffer());
  }
  rows.push(row);
}
await sharp({ create: { width: 400 * POSES.length, height: 450 * rows.length, channels: 3, background: "#000" } })
  .composite(rows.flatMap((r, y) => r.map((input, x) => ({ input, left: x * 400, top: y * 450 })))).png().modulate({ brightness: Number(process.env.LIGHT ?? 1) }).toFile(`shots/boss_${tag}.png`);
await browser.close();
console.log(errors.join("\n"));
