import { chromium } from "playwright";
import { createServer } from "vite";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
const live = process.argv.includes("--live");
const server = live
  ? null
  : await createServer({
      server: { host: "127.0.0.1", port: 4128, strictPort: true },
    });
await server?.listen();
await mkdir(".temp", { recursive: true });
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage({
    viewport: { width: 844, height: 390 },
    isMobile: true,
    hasTouch: true,
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(110000);
  await p.goto(
    live
      ? "https://qaradicalloop.github.io/Road-Fury/?horse-check"
      : "http://127.0.0.1:4128/",
  );
  const horse = p.getByText("Horse Racing", { exact: true });
  await horse.waitFor();
  await p.waitForTimeout(1600);
  const snap = (n) =>
    p.screenshot({ path: ".temp/" + n + ".jpg", quality: 83 });
  await snap("bike-entry");
  await horse.tap();
  await p.getByText("Multiplayer", { exact: true }).waitFor();
  await p.waitForTimeout(1300);
  await snap("mobile-menu");
  await p.getByText(/Single player/).tap();
  const dev = await p.context().newCDPSession(p);
  const touchPoints = [];
  for (const name of ["Gallop", "Sprint", "◀"]) {
    const r = await p.getByRole("button", { name, exact: true }).boundingBox();
    touchPoints.push({
      x: r.x + r.width / 2,
      y: r.y + r.height / 2,
      id: touchPoints.length,
    });
    await dev.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints,
    });
  }
  await p.waitForFunction(() => document.querySelector("progress")?.value < 88);
  await snap("mobile-gallop");
  await dev.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await p.getByRole("button", { name: "Rear", exact: true }).tap();
  await p.getByText(/Rearing/).waitFor({ timeout: 6000 });
  await p.waitForTimeout(1720);
  await snap("mobile-rear");
  await p.getByText(/Rearing/).waitFor({ state: "hidden", timeout: 6500 });
  await p.getByText("Pause", { exact: true }).tap();
  await p.getByText("Paused", { exact: true }).waitFor();
  await p.getByText("Resume", { exact: true }).tap();
  await p.getByText(/Horse menu/).tap();
  await p.getByText(/Motorcycles/).tap();
  await p.getByText("Quick Race", { exact: true }).waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "PASS bike menu, touch gallop, sprint, steering, rear, pause, return to bike menu",
  );
} finally {
  await b.close();
  await server?.close();
}
