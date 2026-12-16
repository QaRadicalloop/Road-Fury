import { it, expect, beforeAll } from "vitest";
import { Race } from "../../src/game/race";
import { initPhysics } from "../../src/game/physics";
beforeAll(initPhysics);
function track() {
  const r = new Race(0, 1, 0, { mode: "solo", route: 4 });
  r.countdown = 0;
  r.traffic = [];
  r.player.v = 22;
  return r;
}
it("U lifts, adds speed, respects braking and resets without spending nitro", () => {
  const r = track(),
    flat = track();
  r.press("u");
  flat.press("w");
  for (let i = 0; i < 155; i++) {
    r.update();
    flat.update();
  }
  expect(r.wheelie).toBeGreaterThan(0.45);
  expect(r.player.v).toBeGreaterThan(flat.player.v);
  expect(r.player.v).toBeLessThan(30);
  expect(r.player.nitro).toBe(5);
  r.press("s");
  for (let i = 0; i < 32; i++) r.update();
  expect(r.wheelie).toBeLessThan(0.01);
});
it("drifts only with direction, slides on release and recovers", () => {
  for (const key of ["a", "d"]) {
    const r = track();
    r.press("f");
    r.update();
    expect(r.player.slide).toBe(0);
    r.press(key);
    for (let i = 0; i < 18; i++) r.update();
    expect(r.player.slide * (key === "a" ? -1 : 1)).toBeGreaterThan(0.8);
    const x = r.player.x;
    r.keys.clear();
    r.update();
    expect(Math.abs(x - r.player.x)).toBeGreaterThan(0.02);
    for (let i = 0; i < 80; i++) r.update();
    expect(r.player.slide).toBe(0);
  }
});
