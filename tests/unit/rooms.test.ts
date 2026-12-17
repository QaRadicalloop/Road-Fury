import { test, expect } from "vitest";
import { Match, raceView, validRoster, validFrame } from "../../src/game/match";
import { backup, restore } from "../../src/game/backup";
import { fresh, reward } from "../../src/game/store";

const players = Array.from({ length: 12 }, (_, i) => ({
  id: "rider-" + i,
  name: "Rider " + i,
  bike: i % 4,
  manual: false,
  ready: true,
}));
test("backup restores owned bikes, settings, coins and history, malformed data is rejected", () => {
  const data = { ...fresh(), coins: 6300, owned: [0, 1], selected: 1 };
  data.settings.resolution = 85;
  expect(restore(backup(data))).toEqual(data);
  for (const invalid of [
    "{}",
    "{",
    backup({ ...data, owned: [1] }),
    backup({ ...data, coins: -1 }),
    backup({ ...data, selected: 3 }),
    backup({ ...data, history: [{} as any] }),
  ])
    expect(() => restore(invalid)).toThrow();
});
test("private race uses actual participants, shared combat and host input validation", () => {
  expect(validRoster(players)).toBe(true);
  expect(validRoster([...players, players[0]])).toBe(false);
  const m = new Match(players, 0);
  const r = m.races[0],
    g = m.races[1];
  expect(r.ai.length).toBe(11);
  expect(r.traffic.length).toBe(0);
  for (let i = 0; i < 182; i++) m.tick();
  m.control(0, { type: "input", mask: 1, tilt: 0, press: ["e", "e"] });
  expect(g.player.health).toBeLessThan(100);
  expect(r.hits).toBe(1);
  m.tick();
  expect(r.player.v).toBeGreaterThan(0);
  expect(g.player.v).toBe(0);
  const view = raceView(players, 1, 0, 0);
  const snap = m.snapshot();
  expect(validFrame(snap, 12)).toBe(true);
  view.receive(snap);
  expect(view.r.player.health).toBe(g.player.health);
  expect(view.r.ai[0].name).toBe("Rider 0");
  expect(validFrame({ rows: [{}], done: false }, 1)).toBe(false);
  m.drop(1);
  expect(g.result?.rank).toBe(0);
});
test("two riders complete a shared race with ordered results, no repeated reward", () => {
  const racers = players.slice(0, 2);
  const m = new Match(racers, 0);
  const views = racers.map((_, i) => raceView(racers, i, 0, 0));
  for (let i = 0; i < 10000 && !m.done; i++) {
    for (const [index, r] of m.races.entries()) {
      m.control(index, {
        type: "input",
        mask: 1,
        tilt: Math.min(1, Math.max(-1, (index ? 2 : -2) - r.player.x)),
        press: [],
      });
    }
    m.tick();
  }
  expect(m.done).toBe(true);
  const snap = m.snapshot();
  for (const v of views) v.receive(snap);
  expect(views.map((v) => v.r.result?.rank)).toEqual([2, 1]);
  const result = views[1].r.result!;
  expect(result.earned).toBeGreaterThan(0);
  const save = reward(fresh(), result);
  expect(reward(save, result).coins).toBe(result.earned);
  expect(restore(backup(save))).toEqual(save);
});
