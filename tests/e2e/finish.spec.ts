import { test, expect } from "@playwright/test";
test("simulate every fixed step from the grid through the finish in Chrome", async ({
  page,
}) => {
  const failures: string[] = [];
  page.on("pageerror", (e) => failures.push(e.message));
  await page.goto("/?qa=1", { waitUntil: "commit" });
  await page.waitForSelector("nav", { timeout: 90000 });
  await page.evaluate(() => {
    const api = window.qa;
    api.configure({ difficulty: 0 });
    api.start();
    const race = api.state().race,
      p = race.player;
    for (let n = 0; n < 60 * 900 && !race.result; n++) {
      const blocked = (x: number) =>
        race.traffic.some(
          (o: any) =>
            o.s > p.s - 10 && o.s - p.s < 48 && Math.abs(o.x - x) < 1.65,
        );
      const diff =
        ([-1.75, -5.25, -3.5].find((x) => !blocked(x)) ?? -3.5) - p.x;
      race.keys.clear();
      race.press("w");
      if (Math.abs(diff) > 0.1) race.press(diff > 0 ? "d" : "a");
      if (p.nitro > 1 && p.s > 80) race.press("shift");
      race.update();
    }
  });
  await page.waitForSelector("article h1");
  await expect(page.locator("article h1")).toContainText("Finish");
  const check = await page.evaluate(() => {
    const { data, race } = window.qa.state();
    return {
      checkpoints: race.checkpoint,
      history: data.history.length,
      coins: data.coins,
      rank: race.result.rank,
    };
  });
  expect(check).toEqual({ checkpoints: 4, history: 1, coins: 3780, rank: 1 });
  await page.waitForTimeout(700);
  await page.screenshot({ path: "reports/complete-race.png" });
  expect(failures).toEqual([]);
});
