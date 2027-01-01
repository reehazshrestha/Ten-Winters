// Contact sheet of the hero from front and side. Usage: node tools/posesheet.mjs <tag> clip@t:sheathed ...
// → shots/pose_<tag>.png (needs the dev server on :5411).
import sharp from "sharp";
import { launch } from "./gpu.mjs";

const [tag, ...specs] = process.argv.slice(2);
process.env.DUEL_URL ??= "http://localhost:5411/";
const { browser, page, errors } = await launch({ width: 640, height: 720 });
await page.goto((process.env.DUEL_URL) + "?debug=anim", { waitUntil: "load" });
await page.waitForFunction(() => window.__duel?.ready && window.__duel.anim, null, { timeout: 90000 });
await page.waitForTimeout(1500);
await page.addStyleTag({ content: "body>*:not(canvas){display:none!important}" });
const rows = [];
for (const spec of specs) {
  const [pose, sheathed] = spec.split(":");
  const [clip, t] = pose.split("@");
  const row = [];
  for (const view of [[3.2, 0, 0], [0, 3.2, 0], [-3.2, 0.8, 0.3]]) {
    await page.evaluate(([clip, t, view, sheathed]) => {
      const { anim, game } = window.__duel;
      game.playerBody.setSheathed(sheathed === "1", true);
      // A scrub does not step the body, so set the drawn or stowed sword by hand.
      for (const o of game.playerBody.active.swordSocket.children) o.visible = sheathed !== "1";
      game.bossBody.setVisible(false);
      anim.view(...view);
      anim.scrub("player", clip, +t);
    }, [clip, t, view, sheathed]);
    await page.waitForTimeout(150);
    row.push(await sharp(await page.screenshot()).resize(320, 360).toBuffer());
  }
  rows.push(row);
}
await sharp({ create: { width: 960, height: 360 * rows.length, channels: 3, background: "#000" } })
  .composite(rows.flatMap((r, y) => r.map((input, x) => ({ input, left: x * 320, top: y * 360 }))))
  .png().toFile(`shots/pose_${tag}.png`);
await browser.close();
if (errors.length) console.log(errors.join("\n"));
