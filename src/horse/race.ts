export const names = [
  "Copper",
  "Midnight",
  "Blaze",
  "Storm",
  "Ginger",
  "Pearl",
];
export const colors = [
  "#ff4528",
  "#1767eb",
  "#ffc82e",
  "#168855",
  "#ae4ad1",
  "#36bfd3",
];
export const rearDuration = 2.2;
export function cadence(speed: number) {
  return speed < 0.5
    ? 0
    : speed < 4
      ? Math.max(0.42, speed / 2.1)
      : speed < 8
        ? 1.24 + (speed - 4) * 0.115
        : 1.65 + (speed - 8) * 0.063;
}
export const length = 800,
  R = 200 / Math.PI;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export function track(d: number, lane = 0) {
  const s = ((d % 800) + 800) % 800;
  const t =
    s < 200
      ? 0
      : s < 400
        ? (s - 200) / R
        : s < 600
          ? Math.PI
          : (s - 600) / R + Math.PI;
  return {
    x: R - (R - lane) * Math.cos(t),
    z:
      (s < 200 ? s : s < 400 ? 200 : s < 600 ? 600 - s : 0) +
      (R - lane) * Math.sin(t),
    t,
  };
}
export function field(humans: string[]) {
  return names.map((name, i) => ({
    name: humans[i] || name,
    bot: i >= humans.length,
    s: 0,
    lane: (i - 2.5) * 1.95,
    v: 0,
    energy: 100,
    finish: 0,
    sprint: false,
    draft: false,
    out: false,
    rear: 0,
    stopping: false,
    cooldown: 0,
  }));
}
export type Horse = ReturnType<typeof field>[number];
export const order = (a: Horse, b: Horse) =>
  Number(a.out) - Number(b.out) ||
  (a.finish || Infinity) - (b.finish || Infinity) ||
  b.s - a.s;
export class Derby {
  time = -3;
  done = false;
  horses: Horse[];
  constructor(names: string[]) {
    this.horses = field(names);
  }
  tick(inputs: number[], dt = 1 / 60) {
    if (this.done) return;
    this.time += dt;
    if (this.time <= 0) return;
    const pack = this.horses;
    for (const [i, h] of pack.entries()) {
      if (h.out || h.finish) continue;
      const keys = inputs[i] || 0,
        others = pack.filter((o) => o !== h && !o.out && !o.finish);
      h.cooldown = Math.max(0, h.cooldown - dt);
      if (keys & 16 && !h.cooldown && !h.bot) {
        h.stopping = true;
        h.cooldown = 4.5;
      }
      if (h.stopping) {
        h.sprint = false;
        h.v = Math.max(0, h.v - dt * 24);
        if (h.v === 0) {
          h.stopping = false;
          h.rear = rearDuration;
        }
      }
      if (h.rear > 0) {
        h.rear = Math.max(0, h.rear - dt);
        h.draft = false;
        continue;
      }
      const front = others.find(
        (o) => Math.abs(o.lane - h.lane) < 1.2 && o.s > h.s && o.s - h.s < 8,
      );
      const turn = h.bot
        ? front && front.s - h.s < 4
          ? h.lane > 3
            ? -1
            : 1
          : Math.sign(Math.round((4 - i * 1.32 - h.lane) * 2))
        : Number(!!(keys & 2)) - Number(!!(keys & 4));
      const lane = clamp(
        h.lane + turn * dt * Math.min(3.9, h.v * 0.45),
        -5.8,
        5.8,
      );
      if (
        !others.some(
          (o) => Math.abs(o.lane - lane) < 1.12 && Math.abs(o.s - h.s) < 2.7,
        )
      )
        h.lane = lane;
      h.draft = !!front && front.s - h.s > 2.7;
      const go = !h.stopping && (h.bot || !!(keys & 1));
      const dash = h.bot
        ? h.s > 550 + i * 20 || (this.time + i * 3) % 15 < 2.5
        : !!(keys & 8);
      h.sprint = go && dash && h.energy > (h.sprint ? 0 : 12);
      h.energy = clamp(
        h.energy + dt * (h.sprint ? -7.6 : go ? 1.25 + (h.draft ? 2 : 0) : 5),
        0,
        100,
      );
      const target = go
        ? (h.sprint ? 20.8 : 15.6) +
          (h.draft ? 0.65 : 0) -
          (h.bot ? i * 0.108 : 0)
        : 0;
      if (!h.stopping)
        h.v += clamp(target - h.v, -dt * 5, dt * (h.sprint ? 5.6 : 4));
      let ds = h.v * dt * (h.s % 400 >= 200 ? R / (R - h.lane) : 1);
      for (const o of others)
        if (
          Math.abs(o.lane - h.lane) < 1.12 &&
          o.s > h.s &&
          o.s - h.s < 2.7 + ds
        ) {
          ds = Math.max(0, o.s - h.s - 2.7);
          h.v = Math.min(h.v, o.v);
        }
      h.s += ds;
      if (h.s >= length) {
        h.finish = this.time - (dt * (h.s - length)) / ds;
        h.s = length;
        h.sprint = false;
      }
    }
    const first = Math.min(...pack.map((h) => h.finish || Infinity));
    this.done =
      pack.every((h) => h.out || h.finish) ||
      this.time >= Math.min(120, first + 25);
  }
}
