import { beforeAll, expect, it, describe } from "vitest";
import { initPhysics, overlap, step } from "../../src/game/physics";
import { Race, inRange } from "../../src/game/race";
import { bonus, bikes, gates } from "../../src/game/config";
import { decode, fresh, purchase, reward } from "../../src/game/store";
import { road, xyz } from "../../src/game/route";
beforeAll(initPhysics);
function race() {
  let r = new Race();
  r.countdown = 0;
  return r;
}
function advance(r: Race, n = 1) {
  for (let i = 0; i < n; i++) r.update();
}
describe("fixed step racing", () => {
  it("holds the grid for three seconds then all rivals move", () => {
    const r = new Race();
    r.press("w");
    advance(r, 179);
    expect(r.player.v).toBe(0);
    const starts = r.ai.map((q) => q.s);
    advance(r, 100);
    expect(r.player.v).toBeGreaterThan(4);
    expect(r.ai.every((q, i) => q.s > starts[i])).toBeTruthy();
  });
  it("steers, brakes, rotates camera and shifts manually", () => {
    const r = race();
    r.player.v = 16;
    r.press("a");
    advance(r, 12);
    let x = r.player.x;
    expect(x).toBeLessThan(-1.6);
    r.keys.clear();
    r.press("d");
    advance(r, 14);
    expect(r.player.x).toBeGreaterThan(x);
    r.press(" ");
    advance(r, 38);
    expect(r.player.v).toBeLessThan(5);
    r.press("c");
    expect(r.camera).toBe(1);
    r.manual = true;
    r.gear = 1;
    r.press(".");
    expect(r.gear).toBe(2);
  });
  it("depletes one tank over 5 seconds and enforces bike limits", () => {
    for (let i = 0; i < 4; i++) {
      let r = new Race(i);
      r.countdown = 0;
      r.ai = [];
      r.traffic = [];
      r.pickups = [];
      r.press("shift");
      r.press("w");
      advance(r, 301);
      expect(r.player.nitro).toBe(0);
      expect(r.player.v).toBeGreaterThan(20);
      advance(r, 600);
      expect(r.player.v * 3.6).toBeLessThanOrEqual(bikes[i].max + 0.1);
    }
  });
  it("uses sided, close-range combat with cooldown and kick reach", () => {
    const r = race(),
      p = r.player,
      q = r.ai[0];
    r.ai = [q];
    q.x = p.x + 1;
    q.s = p.s;
    expect(r.attack(p, -1)).toBe(false);
    expect(q.health).toBe(100);
    expect(r.attack(p, 1)).toBe(false);
    p.cool = 0;
    expect(r.attack(p, 1)).toBe(true);
    expect(q.health).toBeLessThan(100);
    expect(r.hits).toBe(1);
    q.protect = 0;
    q.x = p.x + 2;
    expect(inRange(p, q, 1)).toBe(false);
    expect(inRange(p, q, 2)).toBe(true);
    q.s = 5;
    expect(inRange(p, q, 2)).toBe(false);
  });
  it("uses Rapier shapes and recovers without skipping", () => {
    expect(overlap(0.1, 1)).toBeTruthy();
    expect(overlap(2, 1)).toBeFalsy();
    const r = race(),
      p = r.player;
    r.traffic[0].s = 0;
    r.traffic[0].x = p.x;
    r.update();
    expect(p.health).toBeLessThan(100);
    p.protect = 0;
    r.damage(p, 1000, 1);
    expect(p.crash).toBeGreaterThan(0);
    advance(r, 190);
    expect(p.health).toBe(80);
    expect(p.s).toBe(0);
  });
  it("ends in DNF only after exhausting two recoveries", () => {
    let r = race();
    r.ai = [];
    r.traffic = [];
    for (let i = 1; i <= 3; i++) {
      r.player.protect = 0;
      r.damage(r.player, 150, 1);
      advance(r, 160);
      expect(!!r.result).toBe(i === 3);
    }
    expect(r.result?.rank).toBe(0);
    expect(r.result?.earned).toBe(0);
  });
  it("keeps traffic out of the start grid and maintains lane direction", () => {
    const r = race();
    expect(r.traffic.every((v) => v.s > 100 && v.x * v.v < 0)).toBe(true);
    for (let i = 0; i < 1000; i++) {
      const old = r.traffic.map((o) => o.id);
      r.update();
      r.traffic.forEach((o, j) => {
        if (o.id !== old[j]) expect(o.s - r.player.s).toBeGreaterThan(300);
      });
    }
  });
  it("has continuous 12 km lane geometry", () => {
    let longest = 0;
    for (let i = 0; i < 12000; i++) {
      longest = Math.max(longest, xyz(i, 7).distanceTo(xyz(i + 1, 7)));
      expect(Number.isFinite(road(i).angle)).toBe(true);
    }
    expect(longest).toBeLessThan(1.4);
  });
  it("triggers and escapes police, slows the player on contact", () => {
    const r = race();
    r.heatUp();
    expect(r.wanted).toBe(1);
    r.cops[0].s = -100;
    r.police();
    expect(r.wanted).toBe(0);
    r.heatUp();
    r.cops[0].s = 0;
    r.cops[0].x = r.player.x;
    r.police();
    expect(r.penalty).toBeGreaterThan(0);
  });
  it("runs a complete seeded race using steering and throttle without skipping", () => {
    let r = new Race(0, 0),
      p = r.player;
    const seen: number[] = [];
    for (let n = 0; n < 60 * 950 && !r.result; n++) {
      const blocked = (x: number) =>
        r.traffic.some(
          (o) => o.s > p.s - 10 && o.s - p.s < 48 && Math.abs(o.x - x) < 1.65,
        );
      let diff = ([-1.75, -5.25, -3.5].find((x) => !blocked(x)) ?? -3.5) - p.x;
      r.keys.clear();
      r.press("w");
      if (Math.abs(diff) > 0.1) r.press(diff > 0 ? "d" : "a");
      if (p.nitro > 1 && p.s > 80) r.press("shift");
      const cp = r.checkpoint;
      r.update();
      if (cp !== r.checkpoint) seen.push(gates[r.checkpoint - 1]);
    }
    console.log("Full simulation", r.result);
    expect(seen).toEqual(gates);
    expect(r.result?.rank).toBeGreaterThan(0);
    expect(r.ai.every((q) => q.s > 5000)).toBe(true);
  }, 30000);
});
describe("economy", () => {
  it("applies prize table, clean, combat, and overtake bonuses", () => {
    expect(
      [1, 2, 3, 4, 5, 6, 7, 12, 0].map((i) => bonus(i, 0, 0, false)),
    ).toEqual([2500, 1800, 1200, 700, 700, 700, 300, 300, 0]);
    expect(bonus(1, 2, 1, true)).toBe(3065);
  });
  it("blocks duplicate results and purchases", () => {
    const r = race();
    r.elapsed = 250;
    r.finish(1);
    r.finish(2);
    let d = reward(fresh(), r.result!);
    expect(reward(d, r.result!)).toBe(d);
    expect(purchase(d, 1)).toBe(d);
    d.coins = 6000;
    d = purchase(d, 1);
    expect(d.coins).toBe(1000);
    expect(purchase(d, 1)).toBe(d);
    expect(decode(JSON.stringify(d))).toEqual(d);
  });
  it("handles missing or corrupt saves and invalid selections", () => {
    for (let v of [
      "{",
      null,
      '{"version":1,"selected":3,"coins":-1,"settings":{"quality":7}}',
    ])
      expect(decode(v)).toEqual(fresh());
  });
});
