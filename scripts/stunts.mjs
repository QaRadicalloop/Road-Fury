import { chromium } from "playwright";
import { writeFileSync } from "node:fs";
import assert from "node:assert/strict";
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
  p.setDefaultTimeout(90000);
  const errors = [];
  p.on("pageerror", (e) => {
    console.log(e.message);
    errors.push(String(e));
  });
  p.on("console", (m) => {
    if (m.type() === "error") {
      errors.push(m.text().slice(0, 200));
      console.log(errors.at(-1));
    }
  });
  await p.goto("http://127.0.0.1:5180/?qa=1", { waitUntil: "commit" });
  await p.waitForSelector("nav");
  await p.getByText("Play Race", { exact: true }).click();
  await p.waitForSelector("#hud");
  await p.keyboard.down("w");
  await p.waitForFunction(() => window.qa.state().race.player.v > 9);
  await p.keyboard.down("u");
  await p.waitForFunction(() => window.qa.state().race.wheelie > 0.36);
  await p.screenshot({ path: "reports/wheelie.png" });
  await p.keyboard.up("u");
  await p.getByRole("button", { name: "Drift" }).hover();
  await p.mouse.down();
  await p.keyboard.down("a");
  await p.waitForFunction(() => window.qa.state().race.player.slide < -0.65);
  await p.screenshot({ path: "reports/drift.png" });
  await p.keyboard.up("a");
  await p.mouse.up();
  await p.waitForFunction(() => !window.qa.state().race.player.slide);
  console.log("Stunt controls passed");
  const results = await p.evaluate(async () => {
    const a = window.qa,
      r = a.state().race,
      cv = document.querySelector("canvas"),
      gl = cv.getContext("webgl2");
    const samples = [];
    for (const quality of [2, 0]) {
      r.player.s = r.player.prev = 6285;
      r.player.x = r.player.px = -2;
      r.player.v = 27;
      r.player.protect = 20;
      r.player.health = 100;
      r.wanted = 0;
      r.ai.forEach((o, i) => {
        o.s = o.prev = 6303 + i * 20;
        o.v = 29;
      });
      a.configure({ quality, adaptive: true });
      await new Promise((resolve) => setTimeout(resolve, 2000));
      const start = performance.now(),
        d = [];
      let last = start;
      while (last - start < 5000) {
        await new Promise(requestAnimationFrame);
        const now = performance.now();
        d.push(now - last);
        last = now;
      }
      samples.push({
        quality,
        pixels: [cv.width, cv.height],
        frames: d.length,
        fps: +((1000 * d.length) / (last - start)).toFixed(2),
        p95ms: Math.round(d.sort((a, b) => a - b)[Math.floor(0.95 * d.length)]),
      });
    }
    return {
      renderer: gl.getParameter(
        gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL,
      ),
      samples,
    };
  });
  console.log(results);
  writeFileSync(
    "reports/stunt-performance.json",
    JSON.stringify(results, null, 2),
  );
  await p.setViewportSize({ width: 896, height: 414 });
  await p.evaluate(() => window.qa.configure({ touch: true }));
  await p.waitForTimeout(800);
  await p.screenshot({ path: "reports/mobile-stunts.png" });
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
