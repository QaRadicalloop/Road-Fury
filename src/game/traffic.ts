import { hash } from "./route";
import { clamp } from "./config";
import { step } from "./physics";
export const kinds = [
  "car",
  "suv",
  "truck",
  "bus",
  "auto",
  "scooter",
  "moto",
] as const;
export function vehicle(i: number, s: number) {
  const k = Math.floor(hash(i + 32) * 7),
    lane = Math.floor(hash(i + 7) * 4),
    dir = lane < 2 ? 1 : -1,
    cruise = dir * (10 + hash(i + 11) * 9);
  return {
    id: i,
    s,
    x: (lane - 1.5) * 3.5,
    lane,
    dir,
    cruise,
    v: cruise,
    k,
    w: [0.89, 1, 1.13, 1.18, 0.68, 0.32, 0.35][k],
    len: [2.1, 2.3, 3.8, 5, 1.4, 0.88, 0.91][k],
    passed: false,
  };
}
export type Vehicle = ReturnType<typeof vehicle>;
export function trafficTick(cars: Vehicle[], s: number, elapsed: number) {
  for (let i = 0; i < cars.length; i++) {
    const a = cars[i];
    if ((a.s < s - 130 && a.dir < 0) || a.s < s - 480 || a.s > s + 700) {
      const b = vehicle(a.id + 31, s + 385 + hash(a.id + elapsed) * 165);
      for (
        let j = 0;
        j < 32 &&
        cars.some(
          (c) => c !== a && Math.abs(c.s - b.s) < (c.lane === b.lane ? 52 : 12),
        );
        j++
      )
        b.s += 14;
      Object.assign(a, b);
    }
    let ahead: Vehicle | undefined;
    for (const c of cars) {
      if (c === a || c.lane !== a.lane) continue;
      const gap = (c.s - a.s) * a.dir;
      if (gap > 0 && gap < 30) {
        ahead = c;
        break;
      }
    }
    a.v += clamp((ahead ? ahead.v - a.dir * 1.5 : a.cruise) - a.v, -0.1, 0.1);
    a.s += a.v * step;
  }
}
