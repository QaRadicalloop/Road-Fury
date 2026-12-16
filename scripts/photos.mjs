import { chromium } from "playwright";
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 850 } });
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.stack);
  });
  p.on("console", (m) => {
    if (m.type() === "error") {
      errors.push(m.text());
      console.log(m.text().slice(-1600));
    }
  });
  await p.goto("http://127.0.0.1:5180/?qa=1", { waitUntil: "commit" });
  await p.waitForSelector("nav", { timeout: 60000 });
  const snap = async (n) => {
    await p.waitForTimeout(620);
    await p.screenshot({ path: "reports/" + n + ".png" });
    console.log(n);
  };
  await snap("hero");
  await p.evaluate(() => {
    const { state, set, start } = window.qa;
    set({ data: { ...state().data, owned: [0, 1, 2, 3], selected: 1 } });
    start();
    const r = state().race;
    r.countdown = 0;
    r.update = () => {};
    r.elapsed = 7.64;
    r.player.v = 31;
    r.gear = 4;
    r.rpm = 0.85;
  });
  async function position(name, s, weather, bike, camera, lean) {
    await p.evaluate(
      ({ s, weather, bike, camera, lean }) => {
        const { state, configure, set, start } = window.qa;
        if (state().race.bike !== bike) {
          set({ data: { ...state().data, selected: bike } });
          start();
        }
        configure({ weather, adaptive: false, quality: 2 });
        const r = state().race;
        r.countdown = 0;
        r.update = () => {};
        r.elapsed = 7.64 + s / 37;
        r.player.v = 31;
        r.gear = 4;
        r.rpm = 0.85;
        r.checkpoint = s > 9000 ? 3 : s > 5000 ? 2 : s > 2000 ? 1 : 0;
        r.camera = camera;
        r.player.s = r.player.prev = s;
        r.player.x = r.player.px = -1.5;
        r.player.lean = lean;
        r.ai.forEach((a, i) => {
          a.s = a.prev = s + (camera === 4 ? -1 : 1) * (3 + i * 3.2);
          a.x = a.px = [1.3, -4.8, 4.6, -0.6][i % 4];
          a.lean = lean * 0.46;
          a.v = 29;
        });
      },
      { s, weather, bike, camera, lean },
    );
    await snap(name);
  }
  await position("race-day", 56, 2, 1, 0, 0);
  await position("sunset", 9770, 1, 1, 0, 0);
  await position("front", 9560, 1, 3, 4, 0.66);
  await position("lean", 6310, 2, 2, 4, 0.848);
  await position("corner", 6310, 2, 3, 2, -0.85);
  await position("starter", 130, 2, 0, 4, -0.785);
  await position("rain", 3150, 3, 1, 0, 0.22);
  await position("ridge", 5700, 1, 1, 2, 0.17);
  if (errors.length) throw Error(errors[0]);
} finally {
  await b.close();
}
