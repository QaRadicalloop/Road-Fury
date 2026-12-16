import { preview } from "vite";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const live = process.argv.includes("--live");
const server = live
  ? null
  : await preview({
      base: "/Road-Fury/",
      preview: { port: 4179, host: "127.0.0.1", strictPort: true },
    });
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  for (const block of live ? [false] : [true, false]) {
    const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    try {
      p.setDefaultTimeout(240000);
      const errors = [],
        seen = new Set();
      let retried = false;
      if (block)
        await p.route("**/*", async (route) => {
          const url = route.request().url();
          if (url.endsWith("/start/sky.webp") && !retried) {
            retried = true;
            return route.abort();
          }
          if (
            /(\.ktx2|\.hdr|\.jpg|\.png|rapier-.*\.js|bike[123]\.glb)$/.test(url)
          )
            return route.abort();
          return route.continue();
        });
      p.on("pageerror", (e) => {
        errors.push(e.message);
        console.log(e.message);
      });
      p.on("response", (r) => {
        if (r.status() >= 400) errors.push(r.url());
        else seen.add(new URL(r.url()).pathname);
      });
      p.on("console", (m) => {
        if (m.type() === "error" && !block) console.log(m.text().slice(0, 180));
      });
      const t = Date.now();
      const r = await p.goto(
        live
          ? "https://qaradicalloop.github.io/Road-Fury/"
          : "http://127.0.0.1:4179/Road-Fury/",
        { waitUntil: "commit" },
      );
      assert.equal(r.status(), 200);
      console.log(
        p.url(),
        await p.locator("script[type=module]").first().getAttribute("src"),
      );
      const play = p.getByText("Play Race", { exact: true });
      await play
        .or(p.getByRole("button", { name: "Reload", exact: true }))
        .first()
        .waitFor();
      console.log(
        "Start screen",
        Date.now() - t,
        "ms",
        (await p.locator("body").innerText()).slice(0, 120),
      );
      assert(await play.isVisible());
      assert(seen.has("/Road-Fury/start/light.bin"));
      assert(seen.has("/Road-Fury/assets/bike0.glb"));
      if (block) assert(retried);
      await play.click();
      await p.waitForSelector("#hud");
      await p.keyboard.down("w");
      await p.waitForTimeout(8200);
      await p.screenshot({
        path:
          ".temp/" +
          (live ? "live" : block ? "interrupted" : "complete") +
          "-pages.png",
      });
      await p.keyboard.up("w");
      await p.keyboard.press("Escape");
      await p.getByText("Resume", { exact: true }).waitFor();
      assert.deepEqual(errors, []);
      console.log("PASS race and pause", { block, live, requests: seen.size });
    } finally {
      await p.close();
    }
  }
} finally {
  await browser.close();
  server?.httpServer.close();
}
