import { preview } from "vite";
import { chromium } from "@playwright/test";
import { strict as assert } from "node:assert";
const server = await preview({
  preview: { host: "127.0.0.1", port: 4180, strictPort: true },
});
let browser;
try {
  browser = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  let failures = [];
  p.on("pageerror", (e) => failures.push(String(e)));
  p.on("response", (r) => {
    if (r.status() >= 400) failures.push(r.url());
  });
  p.on("console", (m) => {
    if (m.type() === "error") failures.push(m.text().slice(0, 220));
  });
  await p.goto("http://127.0.0.1:4180/?qa=1");
  await p.waitForSelector("nav", { timeout: 90000 });
  assert.equal(await p.evaluate(() => typeof window.qa), "undefined");
  await p.getByText("Settings", { exact: true }).click();
  await p.getByText("Graphics", { exact: true }).click();
  await p.getByText("Ultra", { exact: true }).click();
  await p.getByText("BACK", { exact: true }).click();
  await p.getByText("Play Race", { exact: true }).click();
  await p.waitForSelector("#hud");
  await p.keyboard.down("w");
  await p.waitForTimeout(5800);
  await p.keyboard.press("Escape");
  await p.getByText("Resume", { exact: true }).waitFor();
  assert.deepEqual(failures, []);
  console.log(
    "PASS production menu, Ultra rendering, race start, pause, no test API, no HTTP or script errors",
  );
} finally {
  await browser?.close();
  server.httpServer.close();
}
