import { expect, test } from "vitest";
import {
  Match,
  raceView,
  validRoster,
  clipDuration,
} from "../../src/game/match";
import { standard } from "../../src/game/look";

const riders = ["A", "B"].map((name, i) => ({
  name,
  id: name,
  manual: false,
  bike: i,
  ready: true,
  look: { ...standard, character: i, top: i * 5 },
}));
test("rider kit travels in the roster, not in every frame", () => {
  expect(validRoster(riders)).toBe(true);
  expect(validRoster([{ ...riders[0], look: { ...standard, top: 6 } }])).toBe(
    false,
  );
  const view = raceView(riders, 1, 0, 0);
  expect(view.r.look).toEqual(riders[1].look);
  expect(view.r.remoteLooks).toEqual([standard]);
  expect(JSON.stringify(new Match(riders, 0).snapshot())).not.toContain(
    "character",
  );
});
test("each finisher gets one local clip and the host never cuts off a slower rider", () => {
  const host = new Match(riders, 0);
  const [a, b] = riders.map((_, i) => raceView(riders, i, 0, 0));
  function finish(i: number) {
    const r = host.races[i];
    r.countdown = 0;
    r.player.s = r.to;
    r.checkpoint = r.gates.length;
    host.tick();
    a.receive(host.snapshot());
    b.receive(host.snapshot());
  }
  finish(0);
  expect(a.r.celebration?.rank).toBe(1);
  expect(b.r.celebration).toBeUndefined();
  a.r.networkFrame!(10);
  for (let i = 0; i < 60 * 47; i++) host.tick();
  expect(host.done).toBe(false);
  expect(host.races[1].elapsed).toBeGreaterThan(40);
  finish(1);
  expect(host.done).toBe(true);
  expect(a.r.celebration).toEqual({
    time: clipDuration,
    rank: 1,
    remaining: 0,
  });
  expect(b.r.celebration).toEqual({ time: 0, rank: 2, remaining: 0 });
  expect(b.r.result?.rank).toBe(2);
  expect(raceView(riders, 0, 0, 0).r.celebration).toBeUndefined();
});
