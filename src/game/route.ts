import { Vector3, CatmullRomCurve3 } from "three";
import { clamp } from "./config";
const sin = Math.sin;
// Integrate heading with respect to distance so the pass can double back.
const points: Vector3[] = [];
let x = 0,
  z = 0;
for (let s = -200; s <= 12800; s += 5) {
  const m = clamp(Math.min(s - 5000, 9000 - s) / 280);
  const turn =
    (0.16 * sin(s / 213) + 0.07 * sin(s / 112)) * (1 - m) +
    m *
      (0.86 * sin(s / 146) +
        0.3 * sin(s / 68) +
        1.33 * Math.tanh(4 * sin((s - 5390) / 336)));
  x += 5 * sin(turn);
  z -= 5 * Math.cos(turn);
  points.push(
    new Vector3(
      x,
      3 * sin(s / 216) +
        2 * sin(s / 109) +
        m * (31 + 11 * sin(s / 151) + 5 * sin(s / 67)),
      z,
    ),
  );
}
const path = new CatmullRomCurve3(points, false, "catmullrom");
const at = (s: number) => path.getPoint(clamp((s + 200) / 13000));
const samples = Array.from({ length: 12901 }, (_, i) => {
  const s = i - 150,
    c = at(s),
    d = at(s + 1)
      .sub(at(s - 1))
      .normalize(),
    f = at(s + 9)
      .sub(at(s + 7))
      .normalize();
  const angle = Math.atan2(-d.x, -d.z),
    bend = (d.z * f.x - d.x * f.z) / 8;
  return {
    c,
    angle,
    bend,
    bank: clamp(bend * 6, -0.076, 0.076),
    grade: Math.asin(d.y),
  };
});
// Physics only needs the sampled curvature, not an interpolated 3D transform.
export function curvature(s: number) {
  return samples[Math.floor(clamp(s + 150, 0, samples.length - 1.01))].bend;
}
export function road(s: number) {
  let u = clamp(s + 150, 0, samples.length - 1.01),
    i = Math.floor(u),
    a = samples[i],
    b = samples[i + 1],
    t = u - i;
  if (t === 0) return { ...a, c: a.c.clone() };
  return {
    c: a.c.clone().lerp(b.c, t),
    angle:
      a.angle +
      Math.atan2(Math.sin(b.angle - a.angle), Math.cos(b.angle - a.angle)) * t,
    bend: a.bend,
    bank: a.bank,
    grade: a.grade,
  };
}
export function xyz(s: number, l = 0, h = 0) {
  let { c, angle, bank } = road(s);
  return c.set(
    c.x + l * Math.cos(angle),
    c.y + h + l * bank,
    c.z - l * Math.sin(angle),
  );
}
export const width = (s: number) => 7 + clamp((s - 9000) / 200) * 1.6;
export const inTunnel = (s: number) => s >= 10560 && s <= 10800;
export const bridge = (s: number) => s >= 9360 && s < 10320;
export function hash(n: number) {
  let k = sin(n * 873.37) * 9347;
  return k - Math.floor(k);
}
