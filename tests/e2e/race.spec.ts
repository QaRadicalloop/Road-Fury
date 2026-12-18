import { test, expect, Page } from "@playwright/test";
import { writeFileSync } from "node:fs";
declare global {
  interface Window {
    qa: any;
  }
}
const errors: string[] = [];
const observe = (p: Page) => {
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.status() + " " + r.url());
  });
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 160));
  });
};
async function load(p: Page) {
  observe(p);
  await p.goto("/?qa=1", { waitUntil: "commit" });
  await p.waitForSelector("nav", { timeout: 90000 });
}
async function shot(p: Page, n: string) {
  await p.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
  await p.waitForTimeout(340);
  await p.screenshot({ path: "reports/" + n + ".png", timeout: 45000 });
  console.log(n);
}
test("desktop race, garage and persistence", async ({ page: p }) => {
  await load(p);
  const click = async (name: string) =>
    p
      .getByRole("button", { name: new RegExp("^" + name + "$", "i") })
      .click({ timeout: 20000 });
  await shot(p, "menu");
  for (let s of ["How to Play", "Player Statistics", "Settings"]) {
    await click(s);
    await expect(p.locator("article h1")).toHaveText(s);
    if (s === "Settings") {
      await click("Graphics");
      await click("Low");
      expect(
        await p.evaluate(() => window.qa.state().data.settings.quality),
      ).toEqual(0);
      await click("High");
      await click("Audio");
      await click("Controls");
    }
    await click("Back");
  }
  await click("Garage");
  for (let i = 0; i < 4; i++) {
    if (i) await click("Next bike");
    await shot(p, "garage-" + i);
    if (i)
      await expect(
        p.getByRole("button", { name: "Unlock Bike" }),
      ).toBeDisabled();
  }
  expect(await p.evaluate(() => window.qa.state().data.selected)).toBe(0);
  await p.evaluate(() => {
    const { state, set } = window.qa;
    set({ data: { ...state().data, coins: 5000 } });
  });
  await click("Raiden R15");
  await click("Unlock Bike");
  await click("Select Bike");
  await p.reload({ waitUntil: "commit" });
  await p.waitForSelector("nav", { timeout: 90000 });
  expect(await p.evaluate(() => window.qa.state().data.coins)).toBe(0);
  expect(await p.evaluate(() => window.qa.state().data.selected)).toBe(1);
  await click("Play Race");
  await p.waitForSelector("#hud");
  await shot(p, "countdown");
  await p.keyboard.down("w");
  await p.waitForFunction(() => window.qa.state().race.elapsed > 0.7);
  expect(
    await p.evaluate(() => window.qa.state().race.player.v),
  ).toBeGreaterThan(0);
  await p.keyboard.down("Shift");
  await p.waitForFunction(() => window.qa.state().race.player.nitro < 4.8);
  await p.keyboard.up("Shift");
  await p.keyboard.press("c");
  expect(await p.evaluate(() => window.qa.state().race.camera)).toBe(1);
  await shot(p, "handlebar");
  await p.keyboard.press("Escape");
  await click("Resume");
  await p.keyboard.press("Escape");
  await click("Restart");
  await p.waitForFunction(() => window.qa.state().race.countdown > 0);
  expect(await p.evaluate(() => window.qa.state().race.elapsed)).toBe(0);
  await p.evaluate(() => {
    let r = window.qa.state().race;
    r.countdown = 0;
    r.elapsed = 34;
    r.player.s = r.player.prev = 875;
    r.player.v = 27;
    r.press("w");
    r.ai.forEach((q: any, i: number) => {
      q.s = q.prev = 884 + i * 5;
      q.v = 27;
    });
  });
  await shot(p, "racing");
  await p.evaluate(() => {
    let r = window.qa.state().race;
    r.elapsed = 185;
    r.checkpoint = 2;
    r.player.s = r.player.prev = 6285;
    r.player.x = -2;
    r.player.v = 32;
    r.ai.forEach((q: any, i: number) => {
      q.s = q.prev = 6303 + i * 20;
      q.v = 32;
    });
  });
  await shot(p, "mountain");
  const result = await p.evaluate(async () => {
    const a = window.qa,
      cv = document.querySelector("canvas")!,
      gl = cv.getContext("webgl2")!;
    const measure = async (q: number) => {
      a.configure({ quality: q, adaptive: true, fps: true });
      await new Promise((r) => setTimeout(r, 1700));
      const start = performance.now();
      let count = 0,
        deltas = [],
        last = start;
      while (performance.now() - start < 4100) {
        await new Promise(requestAnimationFrame);
        count++;
        let now = performance.now();
        deltas.push(now - last);
        last = now;
      }
      return {
        quality: q,
        pixels: [cv.width, cv.height],
        frames: count,
        fps: +((count * 1000) / (last - start)).toFixed(2),
        p95ms: Math.round(
          deltas.sort((a, b) => a - b)[Math.floor(count * 0.95)],
        ),
      };
    };
    return {
      renderer: gl.getParameter(
        gl.getExtension("WEBGL_debug_renderer_info")!.UNMASKED_RENDERER_WEBGL,
      ),
      samples: [await measure(2), await measure(0)],
    };
  });
  console.log(result);
  writeFileSync("reports/performance.json", JSON.stringify(result, null, 2));
  await p.evaluate(() => {
    let r = window.qa.state().race;
    window.qa.configure({ fps: false, quality: 2 });
    r.player.v = 26;
    r.player.cool = r.player.crash = r.player.protect = 0;
    r.player.health = 85;
    let q = r.ai[0];
    q.crash = q.protect = 0;
    r.player.x = r.player.px = -2;
    r.player.prev = r.player.s;
    r.wanted = r.penalty = 0;
    q.x = q.px = r.player.x + 1.3;
    q.prev = q.s = r.player.s + 0.19;
    q.v = r.player.v;
    q.lean = 0;
    r.player.lean = 0;
    q.finished = false;
    r.attack(r.player, 2);
    r.player.anim = 0.26;
    r.update = () => {};
  });
  await shot(p, "combat");
  expect(await p.evaluate(() => window.qa.state().race.hits)).toBe(1);
  await p.evaluate(() => {
    let r = window.qa.state().race;
    delete r.update;
    r.player.s = r.player.prev = 9730;
    r.checkpoint = 3;
    r.wanted = 0;
    r.player.attack = r.player.anim = 0;
  });
  await shot(p, "bridge");
  await p.evaluate(() => {
    let r = window.qa.state().race;
    r.player.s = r.player.prev = 10600;
  });
  await shot(p, "tunnel");
  await p.evaluate(() => {
    let r = window.qa.state().race;
    r.player.s = r.player.prev = 11994;
    r.player.v = 24;
    r.elapsed = 332;
  });
  await p.waitForSelector("article h1");
  await shot(p, "results");
  const coins = await p.evaluate(() => window.qa.state().data.coins);
  expect(coins).toBeGreaterThanOrEqual(2500);
  await click("Race Again");
  await p.waitForSelector("#hud");
  await p.keyboard.press("Escape");
  await click("Main Menu");
  await p.reload({ waitUntil: "commit" });
  await p.waitForSelector("nav", { timeout: 90000 });
  expect(await p.evaluate(() => window.qa.state().data.coins)).toBe(coins);
  expect(errors).toEqual([]);
});
test("multi-touch landscape", async ({ browser }) => {
  const p = await browser.newPage({
    viewport: { width: 896, height: 414 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 1,
  });
  await load(p);
  await shot(p, "mobile-menu");
  await p.getByText("Play Race").tap();
  await p.waitForSelector(".touch");
  await p.waitForFunction(() => window.qa.state().race.countdown === 0);
  const c = await p.context().newCDPSession(p);
  const points = await p.evaluate(() =>
    ["w", "a", "e"].map((s, id) => {
      const b = document
        .querySelector('[data-key="' + s + '"]')!
        .getBoundingClientRect();
      return { x: b.x + b.width / 2, y: b.y + b.height / 2, id };
    }),
  );
  await c.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: points,
  });
  await p.waitForFunction(() => window.qa.state().race.player.v > 2);
  expect(await p.evaluate(() => window.qa.state().race.keys.size)).toBe(3);
  expect(await p.evaluate(() => window.qa.state().race.player.batSide)).toBe(1);
  await shot(p, "mobile");
  await c.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await p.waitForFunction(() => !window.qa.state().race.keys.size);
  const mirror = p.getByRole("button", { name: "Switch mirror" });
  await expect(mirror).toHaveCount(1);
  for (const direction of ["Left", "Right", "Rear"]) {
    await mirror.tap();
    await expect(mirror).toContainText(direction);
  }
  await p.getByRole("button", { name: "Swing bat left" }).tap();
  await p.waitForFunction(() => window.qa.state().race.player.batSide === -1);
  await p.getByTitle("Pause").tap();
  await p.getByText("Resume").tap();
  const measured = await p.evaluate(async () => {
    const t = performance.now();
    let n = 0;
    while (performance.now() - t < 3500) {
      await new Promise(requestAnimationFrame);
      n++;
    }
    const cv = document.querySelector("canvas")!;
    return {
      fps: Number(((n * 1000) / (performance.now() - t)).toFixed(2)),
      frames: n,
      width: cv.width,
      height: cv.height,
    };
  });
  writeFileSync(
    "reports/mobile-performance.json",
    JSON.stringify(measured, null, 2),
  );
  await p.close();
  expect(errors).toEqual([]);
});
