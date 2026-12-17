import { preview } from "vite";
import { chromium } from "playwright";
import { strict as assert } from "node:assert";
const server = await preview({
  base: "/Road-Fury/",
  preview: { port: 4184, host: "127.0.0.1", strictPort: true },
});
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 720 },
  });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 80,
    downloadThroughput: 125000,
    uploadThroughput: 125000,
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(180000);
  for (const run of ["cold", "repeat"]) {
    const t = Date.now();
    await page.goto("http://127.0.0.1:4184/Road-Fury/", {
      waitUntil: "commit",
    });
    const play = page.getByText("Play Race", { exact: true });
    await play.waitFor();
    const menuMs = Date.now() - t;
    await play.click();
    await page.waitForSelector("#hud");
    console.log({ run, menuMs, raceMs: Date.now() - t });
    await page.keyboard.down("w");
    await page.waitForTimeout(6000);
    await page.keyboard.up("w");
    await page.keyboard.press("Escape");
    await page.getByText("Resume", { exact: true }).waitFor();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server.httpServer.close();
}
