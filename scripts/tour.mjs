import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  p.setDefaultTimeout(90000);
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(String(e));
    console.log(e.message.slice(0, 200));
  });
  p.on("console", (m) => {
    if (m.type() === "error") {
      errors.push(m.text().slice(0, 200));
      console.log(errors.at(-1));
    }
  });
  const snap = async (n, t = 850) => {
    await p.waitForTimeout(t);
    await p.screenshot({ path: "reports/" + n + ".png" });
    console.log(n);
  };
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  await p.goto("http://127.0.0.1:5180/?qa=1", { waitUntil: "commit" });
  await p.waitForSelector("nav");
  await snap("menu");
  await click("Career");
  await snap("career");
  await click("Start Race");
  await p.waitForSelector("#hud");
  await snap("grid", 450);
  await p.keyboard.down("w");
  await p.waitForFunction(() => window.qa.state().race.player.v > 13);
  await snap("sprint");
  await p.evaluate(() => {
    const r = window.qa.state().race;
    r.player.s = r.player.prev = r.to - 0.01;
    r.ai.length = 0;
  });
  await p.waitForSelector(".result");
  await p.keyboard.up("w");
  assert.equal(await p.evaluate(() => window.qa.state().data.stars[0]), 3);
  await snap("tour-result");
  await click("Career tour");
  await click("Start Race");
  await p.waitForFunction(() => window.qa.state().race.from === 2000);
  await p.keyboard.press("Escape");
  await click("Restart");
  assert.equal(await p.evaluate(() => window.qa.state().race.from), 2000);
  await p.keyboard.press("Escape");
  await click("Main Menu");
  await click("Quick Race");
  await click("Next Route");
  await click("Next Mode");
  await snap("quick");
  await click("Start Race");
  await p.waitForSelector("#hud");
  assert.equal(await p.evaluate(() => window.qa.state().race.ai.length), 0);
  await p.keyboard.press("Escape");
  await click("Main Menu");
  const coins = await p.evaluate(() => window.qa.state().data.coins);
  await click("Watch Demo");
  await p.waitForFunction(() => window.qa.state().race.elapsed > 1);
  await snap("demo");
  await click("Exit Demo");
  assert.equal(await p.evaluate(() => window.qa.state().data.coins), coins);
  await p.reload({ waitUntil: "commit" });
  await p.waitForSelector("nav");
  assert.equal(await p.evaluate(() => window.qa.state().data.stars[0]), 3);
  await p.setViewportSize({ width: 844, height: 390 });
  await snap("mobile-menu");
  await click("Quick Race");
  await snap("mobile-quick");
  assert.deepEqual(errors, []);
  console.log("Tour smoke test passed");
} finally {
  await b.close();
}
