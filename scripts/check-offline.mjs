import { chromium } from "playwright";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({
    viewport: { width: 1280, height: 720 },
    offline: true,
  });
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(String(e.stack).slice(0, 540));
  });
  p.on("console", (m) => {
    if (m.type() === "error") {
      errors.push(m.text());
      console.log(m.text().slice(0, 650));
    }
  });
  p.on("request", (r) => {
    if (r.url().startsWith("http")) errors.push(r.url());
  });
  await p.goto(pathToFileURL(resolve("Road-Fury-3D.html")).href, {
    waitUntil: "commit",
  });
  await p.waitForSelector("nav", { timeout: 60000 });
  await p.getByText("Settings", { exact: true }).click();
  await p.getByText("Graphics", { exact: true }).click();
  await p.getByRole("button", { name: "Clear", exact: true }).click();
  await p.getByText("BACK", { exact: true }).click();
  await p.getByText("Play Race", { exact: true }).click();
  await p.waitForSelector("#hud");
  await p.getByRole("button",{name:"Wheelie",exact:true}).waitFor();
  await p.keyboard.down("w");
  await p.waitForTimeout(5500);
  await p.screenshot({ path: "reports/offline.png" });
  await p.keyboard.down("v");
  await p.waitForTimeout(400);
  await p.screenshot({ path: "reports/offline-front.png" });
  await p.keyboard.down("u");
  await p.waitForTimeout(560);
  await p.screenshot({ path: "reports/offline-wheelie.png" });
  await p.keyboard.up("u");
  await p.keyboard.down("a");
  await p.waitForTimeout(510);
  await p.screenshot({ path: "reports/offline-turn.png" });
  await p.keyboard.up("a");
  await p.keyboard.up("v");
  await p.keyboard.press("Escape");
  await p.getByText("Resume", { exact: true }).waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "PASS with network disabled. File opened, weather selected, race launched, front view and pause worked.",
  );
} finally {
  await browser.close();
}
