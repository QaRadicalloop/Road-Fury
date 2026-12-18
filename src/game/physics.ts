import { turnLean } from "./corner";
import type Rapier from "@dimforge/rapier3d-compat";
let R: typeof Rapier;
import { bikes, clamp } from "./config";
import { curvature, width } from "./route";
export const step = 1 / 60;
let bikeShape: Rapier.Cuboid;
export async function initPhysics() {
  R = (await import("@dimforge/rapier3d-compat")).default;
  await R.init();
  bikeShape = new R.Cuboid(0.355, 0.7, 0.91);
}
const rot = { x: 0, y: 0, z: 0, w: 1 },
  origin = { x: 0, y: 0, z: 0 };
const bounds = new Map<number, Rapier.Cuboid>();
export function overlap(x: number, s: number, w = 0.355, len = 0.91) {
  if (Math.abs(s) > len + 0.91 || Math.abs(x) > w + 0.355) return false;
  // With identity rotations these two cuboids intersect exactly when both
  // intervals overlap. Use this test while the optional WASM engine loads.
  if (!bikeShape) return true;
  let shape = bounds.get(w);
  if (!shape) {
    shape = new R.Cuboid(w, 0.85, len);
    bounds.set(w, shape);
  }
  return bikeShape.intersectsShape(origin, rot, shape, { x, y: 0, z: s }, rot);
}
export const fighter = (s: number, x: number) => ({
  s,
  x,
  prev: s,
  px: x,
  v: 0,
  lean: 0,
  slide: 0,
  lifting: false,
  liftTap: 0,
  health: 100,
  crash: 0,
  hit: 0,
  cool: 0,
  attack: 0,
  batSide: 1,
  anim: 0,
  boost: false,
  nitro: 5,
  protect: 0,
  knock: 0,
  braking: 0,
});
export type Rider = ReturnType<typeof fighter>;
export function tickRider(p: Rider) {
  p.prev = p.s;
  p.px = p.x;
  for (const key of ["anim", "cool", "hit", "protect"] as const)
    p[key] = Math.max(0, p[key] - step);
  if (!p.anim) p.attack = 0;
  p.x += p.knock * step;
  p.knock *= 0.915;
}
export function drive(
  p: Rider,
  i: number,
  keys: Set<string>,
  gear: number,
  manual: boolean,
  penalty: number,
  tilt: number,
) {
  const bike = bikes[i],
    edge = width(p.s),
    grip = Math.abs(p.x) > edge ? 0.5 : 1;
  const throttle = keys.has("w"),
    hard = keys.has(" "),
    brake = hard || keys.has("s");
  const steer = clamp(+keys.has("d") - +keys.has("a") + tilt, -1, 1);
  const sliding = keys.has("f") && !brake && p.v > 6 && !penalty;
  p.slide += ((sliding ? steer : 0) - p.slide) * (sliding ? 0.14 : 0.086);
  if (Math.abs(p.slide) < 0.002) p.slide = 0;
  p.liftTap =
    brake || sliding || penalty || Math.abs(steer) > 0.5
      ? 0
      : Math.max(0, p.liftTap - step);
  p.lifting =
    (keys.has("u") || p.liftTap > 0) &&
    !brake &&
    !sliding &&
    !penalty &&
    Math.abs(steer) < 0.5 &&
    Math.abs(p.lean) < 0.42;
  p.boost = keys.has("shift") && p.nitro > 0 && !brake && !penalty;
  if (p.boost) p.nitro = Math.max(0, p.nitro - step);
  let max = bike.max / 3.6,
    ratio = p.v / max;
  const nextGear = manual ? gear : clamp(1 + Math.floor(ratio * 5.5), 1, 6);
  const top =
    max *
    (0.82 + (0.18 * p.health) / 100) *
    (p.boost ? 1.18 : p.lifting ? 1.055 : 1) *
    (penalty ? 0.42 : 1) *
    (manual ? Math.min(1, nextGear * 0.195) : 1);
  const force =
    (throttle || p.boost || p.lifting
      ? (3.1 + bike.acc * 0.084) *
        (manual ? 1 / (1 + Math.max(0, gear - ratio * 6 - 1) * 0.3) : 1)
      : -0.9) +
    (p.boost ? 7 : p.lifting ? 1.45 : 0) -
    Math.abs(p.slide) * 1.85;
  const drag = ratio * ratio * 2.8 + (0.98 - grip) * p.v * 0.61;
  p.braking = brake ? (hard ? 1 : 0.68) : 0;
  p.v = Math.max(
    0,
    p.v +
      step *
        (grip * (force - p.braking * (9 + bike.brake * 0.14)) -
          drag -
          (p.v > top ? 14 : 0)),
  );
  if (p.v > top && p.v - top < 0.19) p.v = top;
  const bend = curvature(p.s);
  const direction = clamp(
    steer * (1 - 0.48 * Math.abs(p.slide)) + 0.75 * p.slide,
    -1.18,
    1.18,
  );
  p.lean += (turnLean(direction, bend, p.v, i === 0) - p.lean) * 0.115;
  p.x +=
    step *
    ((direction *
      grip *
      (3.9 + bike.handling * 0.059) *
      Math.min(1, p.v / 10)) /
      (1 + ratio * 0.27) +
      clamp(bend * p.v * p.v * 0.13, -5, 5));
  p.s += p.v * step * (1 - 0.031 * Math.abs(steer));
  return {
    gear: nextGear,
    rpm: clamp(0.12 + (ratio * 5.35) / nextGear, 0.12, 1),
    edge: Math.abs(p.x) > edge + 1,
  };
}
