import { test, expect } from "vitest";
import { Race } from "../../src/game/race";
import { Match, raceView, validRoster } from "../../src/game/match";
import { sendRoster, rosterReader } from "../../src/game/roster";
const members = ["लंबा 🏁 Riders ".repeat(720), "B"].map((name, i) => ({
  name,
  manual: false,
  id: "player-" + i,
  bike: 0,
  ready: true,
}));
test("large Unicode names survive PeerJS packet boundaries", () => {
  expect(validRoster(members)).toBe(true);
  expect(validRoster([{ ...members[0], name: "   " }])).toBe(false);
  const messages: unknown[] = [];
  const read = rosterReader((m) => messages.push(m));
  const payload = { type: "lobby", players: members, route: 4 };
  sendRoster(
    {
      send: (value: unknown) => {
        const wire = JSON.stringify(value);
        expect(new TextEncoder().encode(wire).length).toBeLessThan(16300);
        read(JSON.parse(wire));
      },
    },
    payload,
  );
  expect(messages).toEqual([payload]);
});
test("each tap creates a separate bat swing, holding never auto-repeats", () => {
  const r = new Race(0, 1, 0);
  r.countdown = 0;
  r.ai = [];
  let swings = 0;
  r.fx = (k) => {
    if (k === "punch") swings++;
  };
  r.press("q");
  expect(r.player.attack).toBe(-1);
  r.press("e");
  r.press("q");
  for (let i = 0; i < 8; i++) r.update();
  expect(r.player.attack).toBe(1);
  for (let i = 0; i < 75; i++) r.update();
  expect(swings).toBe(3);
  expect(r.player.anim).toBe(0);
  expect(r.player.batSide).toBe(-1);
});
test("identical route on both bikes and local-only mirror and bat prediction", () => {
  for (let route = 0; route < 5; route++) {
    const match = new Match(members, route);
    const { r, receive } = raceView(members, 1, route, 0);
    expect(match.races.map((p) => [p.from, p.to])).toEqual([
      [r.from, r.to],
      [r.from, r.to],
    ]);
    for (let i = 0; i < 182; i++) match.tick();
    const sent: string[] = [];
    r.transmit = (k) => sent.push(k);
    receive(match.snapshot());
    for (const expected of [1, 2, 0]) {
      r.press("m");
      expect(r.mirror).toBe(expected);
    }
    r.press("e");
    expect(sent).toEqual(["e"]);
    receive(match.snapshot());
    expect(r.player.attack).toBe(1);
    r.networkFrame!(0.24);
    expect(r.player.attack).toBe(0);
  }
});
