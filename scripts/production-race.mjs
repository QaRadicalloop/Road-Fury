import { preview } from "vite";
import { chromium } from "playwright";
import { writeFileSync } from "node:fs";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
const results = [];
try {
  for (const dir of process.argv.length > 2
    ? process.argv.slice(2)
    : ["dist"]) {
    const server = await preview({
      build: { outDir: dir },
      preview: { host: "127.0.0.1", port: 4182, strictPort: true },
    });
    const p = await browser.newPage({ viewport: { width: 1366, height: 768 } });
    try {
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      p.on("response", (r) => {
        if (r.status() >= 400) errors.push(r.url());
      });
      p.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text().slice(0, 200));
      });
      p.setDefaultTimeout(120000);
      await p.addInitScript(() =>
        localStorage.setItem(
          "roadFury.v1",
          JSON.stringify({
            version: 1,
            settings: {
              quality: 2,
              resolution: 100,
              adaptive: false,
              weather: 1,
            },
          }),
        ),
      );
      await p.goto("http://127.0.0.1:4182/", { waitUntil: "commit" });
      await p.getByText("Play Race", { exact: true }).click();
      await p.waitForSelector("#hud");
      await p.keyboard.down("w");
      await p.waitForTimeout(6000);
      const sample = await p.evaluate(async () => {
        const canvas = document.querySelector("canvas");
        const buffer = [canvas.width, canvas.height];
        const frames = [];
        let prev = performance.now(),
          start = prev;
        while (prev - start < 15000) {
          await new Promise(requestAnimationFrame);
          const t = performance.now();
          frames.push(t - prev);
          prev = t;
        }
        frames.sort((a, b) => a - b);
        return {
          buffer,
          fps: +((1000 * frames.length) / (prev - start)).toFixed(2),
          p95: +frames[Math.floor(0.95 * frames.length)].toFixed(1),
          worst: +frames.at(-1).toFixed(1),
          over50: frames.filter((n) => n > 50).length,
          frames: frames.length,
        };
      });
      console.log(dir, sample);
      assert.deepEqual(sample.buffer, [1366, 768]);
      await p.keyboard.up("w");
      await p.keyboard.press("Escape");
      await p.getByText("Resume", { exact: true }).waitFor();
      assert.deepEqual(errors, []);
      results.push({ dir, ...sample });
    } finally {
      await p.close();
      await new Promise((resolve) => server.httpServer.close(resolve));
    }
  }
  writeFileSync(
    "reports/production-race.json",
    JSON.stringify(results, null, 2),
  );
} finally {
  await browser.close();
}
