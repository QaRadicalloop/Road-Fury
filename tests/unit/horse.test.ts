import { expect, test } from "vitest";
import { track, Derby, order } from "../../src/horse/race";
test("all six racing lines follow an unbroken oval", () => {
  for (let l = -5; l <= 5; l += 2)
    for (let d = 0; d < 800; d++) {
      const a = track(d, l),
        b = track(d + 1, l);
      if (Math.abs(Math.hypot(a.x - b.x, a.z - b.z) - 1) > 0.1)
        throw Error("discontinuous track at " + d);
    }
  expect(track(800)).toEqual(track(0));
});
test("countdown, sprint, rail limit, stamina recovery and timed finish", () => {
  const d = new Derby(["One", "Two"]);
  const h = d.horses[0];
  for (let i = 0; i < 175; i++) d.tick([9, 1]);
  expect(h.s).toBe(0);
  for (let i = 0; i < 500; i++) d.tick([13, 1]);
  expect(h.lane).toBe(-5.8);
  const e = h.energy;
  expect(e).toBeLessThan(50);
  for (let i = 0; i < 600; i++) d.tick([1, 1]);
  expect(h.energy).toBeGreaterThan(e);
  for (let i = 0; i < 4000; i++) d.tick([9, 1]);
  expect(d.done).toBe(true);
  expect(d.horses.every((o) => o.finish > 0)).toBe(true);
  expect(h.finish).toBeLessThan(d.horses[1].finish);
  expect([...d.horses].sort(order)[0].finish).toBe(
    Math.min(...d.horses.map((o) => o.finish)),
  );
});
test("a timed sprint and an inside pass can beat the solo field", () => {
  const d = new Derby(["You"]),
    h = d.horses[0];
  for (let i = 0; i < 5000 && !d.done; i++)
    d.tick([1 | (d.time > 7 ? 2 : 0) | (d.time < 10 || h.s > 560 ? 8 : 0)]);
  expect(d.done).toBe(true);
  expect([...d.horses].sort(order)[0]).toBe(h);
});
test("rear slows a moving horse, holds ground and resumes without skipping distance", () => {
  const race = new Derby(["Host", "Guest"]);
  for (let i = 0; i < 440; i++) race.tick([1, 9]);
  const guest = race.horses[1];
  expect(guest.v).toBeGreaterThan(10);
  race.tick([1, 17]);
  expect(guest.stopping).toBe(true);
  for (let i = 0; i < 60; i++) race.tick([1, 1]);
  const stop = guest.s;
  expect(guest.rear).toBeGreaterThan(0);
  expect(guest.v).toBe(0);
  for (let i = 0; i < 75; i++) race.tick([1, 17]);
  expect(guest.s).toBe(stop);
  for (let i = 0; i < 110; i++) race.tick([1, 1]);
  expect(guest.s).toBeGreaterThan(stop);
  expect(guest.rear).toBe(0);
  expect(race.horses[0].rear).toBe(0);
});
test("inactive racer gets DNF and cannot hold the field indefinitely", () => {
  const d = new Derby(["One"]);
  for (let i = 0; i < 7400; i++) d.tick([]);
  expect(d.done).toBe(true);
  expect(d.horses[0].finish).toBe(0);
  expect([...d.horses].sort(order).at(-1)).toBe(d.horses[0]);
});
