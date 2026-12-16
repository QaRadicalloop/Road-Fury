import { it, expect, beforeAll } from "vitest";
import { Race } from "../../src/game/race";
import { initPhysics } from "../../src/game/physics";
import {
  stages,
  stars,
  targetTime,
  nextStage,
  routes,
} from "../../src/game/tour";
import { fresh, reward, decode } from "../../src/game/store";
beforeAll(initPhysics);
it("places each career grid, traffic and finish on the chosen sector", () => {
  let data = fresh();
  for (let id = 0; id < 5; id++) {
    const r = new Race(0, 0, 0, { route: id, mode: "career" });
    expect(r.player.s).toBe(routes[id].from);
    expect(r.ai.every((a) => a.s > r.from && a.s < r.from + 20)).toBeTruthy();
    expect(r.traffic.every((a) => a.s > r.from + 100)).toBeTruthy();
    r.countdown = 0;
    for (const gate of r.gates) {
      r.player.s = r.player.prev = gate - 0.02;
      r.player.v = 22;
      r.update();
      expect(!!r.result).toBe(gate === r.to);
    }
    const result = r.result!;
    expect(stars(result)).toBe(3);
    expect(result.stageBonus).toBe(stages[id].prize);
    data = decode(JSON.stringify(reward(data, result)));
    expect(nextStage(data.stars)).toBe(Math.min(id + 1, 4));
    expect(reward(data, result)).toBe(data);
  }
  expect(data.best).toBe(0);
  expect(data.stars).toEqual([3, 3, 3, 3, 3]);
});
it("keeps the highest rating and never pays the first clear twice", () => {
  const entry = { mode: "career" as const, route: 0 };
  const win = new Race(0, 0, 0, entry);
  win.elapsed = targetTime(0, 0) + 1;
  win.finish(1);
  const d = reward(fresh(), win.result!);
  expect(d.stars[0]).toBe(2);
  const replay = new Race(0, 0, 0, entry, true);
  replay.finish(4);
  expect(stars(replay.result!)).toBe(1);
  expect(replay.result!.stageBonus).toBeUndefined();
  expect(reward(d, replay.result!).stars[0]).toBe(2);
});
it("runs a live demo with no saved rewards, and separates solo records", () => {
  const d = fresh(),
    demo = new Race(3, 0, 0, { mode: "demo", route: 0 });
  for (let j = 0; j < 1000; j++) demo.update();
  expect(demo.player.s).toBeGreaterThan(100);
  demo.finish(1);
  expect(reward(d, demo.result!)).toBe(d);
  const solo = new Race(0, 1, 0, { mode: "solo", route: 4 });
  expect(solo.ai.length).toBe(0);
  solo.elapsed = 405;
  solo.finish(1);
  expect(reward(d, solo.result!)).toMatchObject({ coins: 0, best: 0, wins: 0 });
});
