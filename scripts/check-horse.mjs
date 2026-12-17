import { chromium } from "playwright";
import { createServer } from "vite";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
await mkdir(".temp", { recursive: true });
const live = process.argv.includes("--live"),
  multi = process.argv.includes("--multi");
const server = live
  ? null
  : await createServer({
      server: { host: "127.0.0.1", port: 4183, strictPort: true },
    });
await server?.listen();
const b = await chromium.launch({
  channel: "chrome",
  args: [
    "--enable-unsafe-swiftshader",
    "--disable-background-timer-throttling",
    "--disable-renderer-backgrounding",
  ],
});
const base = live
  ? "https://qaradicalloop.github.io/Road-Fury/"
  : "http://127.0.0.1:4183/";
const errors = [];
const click = (p, name) => p.getByRole("button", { name, exact: true }).click();
async function page() {
  const p = await b.newPage({ viewport: { width: 900, height: 506 } });
  p.setDefaultTimeout(90000);
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  await p.goto(base + "horse.html");
  await p.getByText("Multiplayer", { exact: true }).waitFor();
  return p;
}
try {
  const a = await page();
  const snap = async (n) =>
    a.screenshot({ path: ".temp/" + n + ".jpg", quality: 85 });
  await a.waitForTimeout(1100);
  await snap("turf");
  const ps = [a];
  if (multi) {
    const g = await page();
    ps.push(g);
    for (const [i, p] of ps.entries()) {
      await click(p, "Multiplayer");
      await p.getByPlaceholder("Jockey name").fill(i ? "Guest" : "Host");
    }
    await click(a, "Create room");
    const key = await a.locator("h2").innerText();
    await g.getByPlaceholder("Horse room code").fill(key);
    await click(g, "Join room");
    await g.getByText(/Waiting for the host/).waitFor();
    await click(a, "Start race");
  } else await a.getByText(/Single player/).click();
  for (const p of ps) {
    await p.locator("#hud").waitFor();
    await p.keyboard.down("w");
  }
  await a.waitForTimeout(5500);
  await snap("derby");
  console.log("start", await a.locator("#hud").innerText());
  const rider = ps.at(-1);
  await rider.keyboard.press("u");
  await rider.getByText(/Rearing/).waitFor({ timeout: 6500 });
  await rider.waitForTimeout(1210);
  await rider.screenshot({ path: ".temp/rear.jpg" });
  await rider.getByText(/Rearing/).waitFor({ state: "hidden", timeout: 6000 });
  await rider.waitForFunction(
    () => parseInt(document.querySelector("#meter b").textContent) > 15,
    undefined,
    { timeout: 7500 },
  );
  console.log("Rear and return to gallop passed");
  await a.keyboard.down("Shift");
  await a.waitForTimeout(10000);
  await a.keyboard.up("Shift");
  await snap("bend");
  for (const p of ps)
    await p.getByText("Race results").waitFor({ timeout: 155000 });
  await snap("finish");
  const standings = await a.locator("article div").allTextContents();
  console.log(standings);
  assert.equal(standings.length, 6);
  if (multi)
    assert.deepEqual(
      standings,
      await ps[1].locator("article div").allTextContents(),
    );
  assert.deepEqual(errors, []);
} finally {
  await b.close();
  await server?.close();
}
