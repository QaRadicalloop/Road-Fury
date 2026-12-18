import { bikes, bonus, clamp, distance, gates, Result } from "./config";
import { profile, EventSpec, routes, stages, stars } from "./tour";
import { turnLean } from "./corner";
import { hash, curvature, width } from "./route";
import { drive, fighter, overlap, Rider, step, tickRider } from "./physics";
import { trafficTick, vehicle } from "./traffic";
export const names = [
  "ARJUN",
  "VEER",
  "ZEEN",
  "RAJ",
  "NEHA",
  "MIRA",
  "DEV",
  "OM",
  "TARA",
  "MAX",
  "SAM",
];
export function inRange(p: Rider, q: Rider, attack: number) {
  let dx = (q.x - p.x) * Math.sign(attack);
  return (
    !p.crash &&
    !q.crash &&
    !q.protect &&
    dx > 0.15 &&
    dx < (Math.abs(attack) === 2 ? 2.12 : 1.73) &&
    Math.abs(p.s - q.s) < 1.42
  );
}
export class Race {
  id = crypto.randomUUID();
  standings: { name: string; rank: number; time: number }[] = [];
  look?: import("./look").Look;
  remoteLooks: import("./look").Look[] = [];
  celebration?: { time: number; rank: number; remaining: number };
  remoteBikes: number[] = [];
  remoteLift: number[] = [];
  networkFrame?: (dt: number) => void;
  transmit?: (key: string) => void;
  strike?: (target: Rider, damage: number, side: number) => void;
  position = 0;
  player = fighter(0, -1.48);
  ai = names.map((name, i) => ({
    ...fighter(
      2 + Math.floor(i / 3) * 4,
      [-4.8, -1.48, 2.1][i % 3] + (i % 3 === 1 ? 1.1 : 0),
    ),
    name,
    style: i % 4,
    index: i,
    lane: [-4.8, -1.48, 2.1][i % 3],
    passed: false,
    finished: false,
    wait: 0,
  }));
  traffic = Array.from({ length: 11 }, (_, i) => vehicle(i, 112 + i * 47));
  pickups = Array.from({ length: 44 }, (_, i) => ({
    s: 255 + i * 267,
    x: (((i * 3) % 4) - 1.5) * 3.5,
    taken: false,
  }));
  cops = [fighter(-50, -3), fighter(-80, -5)];
  countdown = 3;
  elapsed = 0;
  gear = 1;
  rpm = 0.1;
  camera = 0;
  mirror = 0;
  // Buffer rapid taps until the previous bat has crossed its target.
  private swings: number[] = [];
  private swingDelay = 0;
  advanceSwing(dt: number) {
    this.swingDelay = Math.max(0, this.swingDelay - dt);
    const p = this.player;
    if (this.networkFrame && Math.abs(p.attack) === 1) {
      p.anim = Math.max(0, p.anim - dt);
      if (!p.anim) p.attack = 0;
    }
    if (this.result || p.crash) {
      this.swings.length = 0;
      return;
    }
    if (!this.swings.length || this.swingDelay > 0) return;
    const side = this.swings.shift()!;
    this.swingDelay = 0.1;
    if (!this.transmit && !p.cool) this.attack(p, side);
    else {
      // Predict the gesture on the local rider. The host alone awards hits.
      p.attack = p.batSide = side;
      p.anim = 0.2;
      this.fx("punch");
    }
  }
  keys = new Set<string>();
  manual = false;
  tilt = 0;
  wheelie = 0;
  top = 0;
  passes = 0;
  hits = 0;
  crashes = 0;
  clean = true;
  checkpoint = 0;
  wanted = 0;
  heat = 0;
  penalty = 0;
  danger = 0;
  lastDamage = -10;
  result?: Result;
  msg = "";
  msgTime = 0;
  fx: (name: string, x?: number) => void = () => {};
  constructor(
    public bike = 0,
    public difficulty = 1,
    public previous = 0,
    public event: EventSpec = { mode: "race", route: 4 },
    private cleared = false,
  ) {
    const { from, to } = routes[event.route];
    this.profile = profile(event.route);
    this.from = from;
    this.to = to;
    this.gates = gates.filter((g) => g > from && g <= to);
    if (event.mode === "solo") this.ai = [];
    if (event.mode === "online") this.traffic = [];
    for (const q of [this.player, ...this.ai, ...this.cops])
      q.prev = q.s += from;
    for (const car of this.traffic) car.s += from;
    if (event.mode === "demo") {
      this.countdown = 0;
      this.player.v = 31;
      this.player.s = this.player.prev = from + 27;
      for (const a of this.ai) {
        a.v = 30;
        a.prev = a.s += 27;
      }
    }
  }
  profile: number[][];
  from: number;
  to: number;
  gates: number[];
  get demo() {
    return this.event.mode === "demo";
  }
  // The showcase uses normal steering, traffic, nitro and collisions.
  autopilot() {
    const p = this.player;
    const lane = [-5.25, -3.5, -1.75, 0]
      .map((x) => {
        let cost =
          Math.abs(x - p.x) * 0.4 +
          Math.abs(x + 2.7 + 2 * Math.sin(this.elapsed * 0.88)) * 0.8;
        for (const o of [...this.ai, ...this.traffic]) {
          const gap = o.s - p.s;
          if (
            gap > -3 &&
            gap < Math.max(12, (p.v - o.v) * 1.45) &&
            Math.abs(o.x - x) < ("w" in o ? o.w + 0.86 : 1.04)
          )
            cost += 12 - gap * 0.09;
        }
        return { x, cost };
      })
      .sort((a, b) => a.cost - b.cost)[0];
    this.tilt = clamp(
      (lane.x - p.x) * 1.27 - curvature(p.s) * p.v * p.v * 0.016,
      -1,
      1,
    );
    this.keys.add("w");
    if (this.elapsed % 12 < 2.7) this.keys.add("shift");
    else this.keys.delete("shift");
    this.camera = [2, 4, 0, 1, 2, 4][Math.floor(this.elapsed / 4) % 6];
  }
  get rank() {
    if (this.position) return this.position;
    let rank = 1;
    for (const q of this.ai) if (q.s > this.player.s || q.finished) rank++;
    return rank;
  }
  message(s: string) {
    this.msg = s;
    this.msgTime = 1.6;
  }
  heatUp() {
    if (this.event.mode === "online") return;
    if (!this.penalty) {
      if (!this.wanted)
        this.cops.forEach((c, i) => {
          c.s = this.player.s - 33 - i * 18;
          c.v = this.player.v + 3;
        });
      this.wanted = Math.min(3, this.wanted + 1);
      this.heat = 16;
    }
  }
  damage(q: Rider, n: number, dir: number) {
    if (q.protect || q.crash) return;
    const player = q === this.player;
    q.health = clamp(
      q.health - (n * 80) / (player ? bikes[this.bike].hp : 80),
      0,
      100,
    );
    q.hit = 0.42;
    q.protect = 0.82;
    q.knock = dir * 6;
    if (player) {
      this.clean = false;
      this.lastDamage = this.elapsed;
      this.fx("crash");
    }
    if (q.health <= 0) {
      q.crash = 2.6;
      q.slide = 0;
      q.liftTap = 0;
      q.lifting = false;
      if (player) this.wheelie = 0;
      q.boost = false;
      q.v = 0;
      if (player) {
        this.crashes++;
        this.message(this.crashes > 2 ? "Bike wrecked" : "Recovering…");
      }
    }
  }
  recover(q: Rider = this.player) {
    if (q.crash > 0 || this.result) return;
    let safe = [-1.75, -5.25, 1.75, 5.25, 0, -3.5, 3.5].find((x) =>
      [...this.traffic, ...this.ai, this.player].every(
        (c) => q === c || Math.abs(c.x - x) > 1.6 || Math.abs(c.s - q.s) > 11,
      ),
    );
    if (safe === undefined) {
      q.crash = 0.25;
      return;
    }
    q.x = q.px = safe;
    q.slide = q.lean = q.knock = q.v = 0;
    q.liftTap = 0;
    q.lifting = false;
    if (q === this.player) this.wheelie = 0;
    q.protect = 2.5;
    if (!q.health) q.health = 80;
  }
  attack(p: Rider, a: number) {
    if (p.cool > 0 || p.crash || this.countdown > 0 || this.result)
      return false;
    const kick = Math.abs(a) === 2;
    p.anim = kick ? 0.46 : 0.2;
    if (!kick) p.batSide = a;
    p.attack = a;
    p.cool = kick ? 1.14 : p === this.player ? 0.095 : 0.68;
    const target = [...this.ai, this.player]
      .filter((q) => q !== p && inRange(p, q, a))
      .sort((x, y) => Math.abs(x.x - p.x) - Math.abs(y.x - p.x))[0];
    if (p === this.player) this.fx(kick ? "kick" : "punch");
    if (!target) return false;
    const defending =
      "style" in target && target.style === 1 && target.cool === 0;
    if (this.strike) this.strike(target, kick ? 26 : 16, Math.sign(a));
    else
      this.damage(
        target,
        (kick ? 26 : 16) *
          (defending ? 0.58 : 1) *
          (target === this.player ? 0.47 + this.difficulty * 0.18 : 1),
        Math.sign(a),
      );
    if (!this.strike) target.v *= kick ? 0.78 : 0.9;
    if (p === this.player) {
      this.hits++;
      this.clean = false;
      this.heatUp();
      this.message(this.to - this.from === distance ? "Hit  +25" : "Hit");
    } else if (target === this.player) {
      target.protect = 2.2;
      this.message(kick ? "Kicked!" : "Bat hit!");
    }
    return true;
  }
  press(k: string) {
    if (k === "m") {
      this.mirror = (this.mirror + 1) % 3;
      return;
    }
    if (k === "q" || k === "e") {
      if (this.countdown > 0 || this.player.crash || this.result) return;
      this.keys.add(k);
      this.swings.push(k === "q" ? -1 : 1);
      this.advanceSwing(0);
      this.transmit?.(k);
      return;
    }
    if (this.transmit && k !== "c" && k !== "v") {
      this.keys.add(k);
      this.transmit(k);
      return;
    }
    if (k === "u" && !this.player.crash) this.player.liftTap = 0.78;
    this.keys.add(k);
    const a = ({ z: -2, x: 2 } as Record<string, number>)[k];
    if (a) this.attack(this.player, a);
    if (k === "c") this.camera = (this.camera + 1) % 5;
    if (k === "r" && !this.countdown && !this.player.protect) this.recover();
    if (k === "h") this.fx("horn");
    if (k === "," || k === ".")
      this.gear = clamp(this.gear + (k === "." ? 1 : -1), 1, 6);
  }
  finish(rank: number) {
    if (this.result) return;
    this.result = {
      id: this.id,
      event: this.event,
      bike: this.bike,
      rank,
      time: this.elapsed,
      avg: ((this.player.s - this.from) * 3.6) / Math.max(0.01, this.elapsed),
      top: this.top,
      passes: this.passes,
      hits: this.hits,
      crashes: this.crashes,
      previous: this.previous,
      earned: bonus(rank, this.passes, this.hits, this.clean),
      clean: this.clean,
    };
    if (this.to - this.from < distance) {
      this.result.earned = Math.round(
        (this.result.earned * (this.to - this.from)) / distance,
      );
    }
    if (this.event.mode === "solo") this.result.earned = 0;
    if (!this.cleared && stars(this.result)) {
      this.result.stageBonus = stages[this.event.route].prize;
      this.result.earned += this.result.stageBonus;
    }
    this.fx(rank && rank <= 3 ? "win" : "lose");
  }
  collide(p: Rider) {
    for (const c of this.traffic) {
      if (!p.protect && overlap(p.x - c.x, p.s - c.s, c.w, c.len)) {
        const delta = Math.abs(p.v - c.v);
        this.damage(p, clamp(9 + delta * 0.94, 11, 100), p.x < c.x ? -1 : 1);
        p.v *= 0.46;
        if (p === this.player) {
          this.fx("horn", c.x - p.x);
          this.heatUp();
        }
      }
    }
  }
  private nearby: (Rider | ReturnType<typeof vehicle>)[] = [];
  think(q: (typeof this.ai)[number]) {
    const i = q.index,
      p = this.player,
      limit = bikes[this.bike].max / 3.6;
    const bend = Math.abs(curvature(q.s + q.v * 0.68));
    const near = this.nearby;
    near.length = 0;
    for (const o of this.ai)
      if (o !== q && Math.abs(o.s - q.s) < 50) near.push(o);
    if (Math.abs(p.s - q.s) < 50) near.push(p);
    for (const o of this.traffic) if (Math.abs(o.s - q.s) < 50) near.push(o);
    q.wait -= step;
    if (q.wait < 0) {
      q.wait = 0.22 + i * 0.013;
      let best = Infinity;
      for (let l of [-5.25, -3.5, -1.75, 0, 1.75, 3.5, 5.25]) {
        let cost = Math.abs(q.x - l) * 0.68 + Math.abs(l + 0.9) * 0.18;
        for (let o of near) {
          let ds = o.s - q.s;
          if (ds < -3 || ds > Math.max(9, (q.v - o.v) * 1.55)) continue;
          let sep = Math.abs(o.x - l);
          if (sep < ("w" in o ? o.w + 0.82 : 1.1)) cost += 14 - ds * 0.09;
          if (q.style === 1 && o === p && sep < 2) cost += 3;
        }
        if (cost < best) {
          best = cost;
          q.lane = l;
        }
      }
      if (!q.cool && q.style !== 1)
        for (let o of [p, ...this.ai]) {
          const a = Math.sign(o.x - q.x) * (i % 2 ? 1 : 2);
          if (
            o !== q &&
            inRange(q, o, a) &&
            hash(i + Math.floor(this.elapsed * 2)) <
              (q.style === 0 ? 0.18 : 0.045) + this.difficulty * 0.043
          ) {
            this.attack(q, a);
            break;
          }
        }
    }
    q.x += clamp(q.lane - q.x, -0.092, 0.092) * Math.min(1, q.v / 6);
    q.x = clamp(q.x, -6.6, 6.6);
    q.lean +=
      (turnLean(
        clamp((q.lane - q.x) * 0.32, -0.64, 0.64),
        curvature(q.s),
        q.v,
        (i + 1) % 4 === 0,
      ) -
        q.lean) *
      0.12;
    q.boost =
      q.nitro > 0 &&
      bend < 0.0018 &&
      q.v > limit * 0.8 &&
      (q.s > this.to - 800 || (q.style === 3 && q.s > 450) || p.s - q.s > 5);
    if (q.boost) q.nitro = Math.max(0, q.nitro - step);
    let target =
      limit *
      (0.81 +
        this.difficulty * 0.075 +
        hash(i + 1) * 0.085 +
        (q.style === 3 ? 0.015 : 0)) *
      (q.boost ? 1.15 : 1) *
      clamp(1 - bend * q.v * 0.55, 0.48, 1);
    if (
      near.some(
        (o) =>
          o.s > q.s &&
          o.s - q.s < 7 &&
          Math.abs(o.x - q.x) < ("w" in o ? o.w + 0.45 : 0.78) &&
          o.v < q.v,
      )
    )
      target *= 0.5;
    q.braking = +(q.v > target + 0.2);
    q.v += clamp(
      target - q.v,
      -0.26,
      (3 + bikes[this.bike].acc * 0.075) *
        step *
        (0.83 + hash(i) * 0.26 + this.difficulty * 0.04),
    );
    q.s += q.v * step;
    this.collide(q);
    if (!p.crash && !q.protect && !p.protect && overlap(q.x - p.x, q.s - p.s)) {
      const dir = p.x > q.x ? 1 : -1;
      this.damage(p, 4, dir);
      this.damage(q, 7, -dir);
      p.v *= 0.94;
    }
    if (q.s >= this.to) q.finished = true;
  }
  police() {
    if (!this.wanted) return;
    const p = this.player;
    this.heat -= step;
    for (let i = 0; i < (this.wanted > 1 ? 2 : 1); i++) {
      let c = this.cops[i];
      c.x += clamp(p.x - c.x, -0.052, 0.052);
      c.v += clamp(
        Math.min((bikes[this.bike].max / 3.6) * 1.04, p.v + 2 + this.wanted) -
          c.v,
        -0.17,
        0.115,
      );
      c.s += step * c.v;
      if (
        Math.abs(p.s - c.s) < (i ? 2 : 3.3) &&
        Math.abs(p.x - c.x) < (i ? 0.74 : 1.28)
      ) {
        this.penalty = 2.4;
        this.wanted = 0;
        this.message("Caught  •  Slowdown");
        return;
      }
    }
    if (this.heat <= 0 || p.s - this.cops[0].s > 85) {
      this.wanted--;
      this.heat = 9;
      this.message(this.wanted ? "Losing pursuit" : "Escaped");
    }
  }
  update() {
    if (this.result) return;
    if (this.countdown > 0) {
      let n = Math.ceil(this.countdown);
      this.countdown = Math.max(0, this.countdown - step);
      if (Math.ceil(this.countdown) !== n)
        this.fx(this.countdown ? "tick" : "go");
      return;
    }
    const p = this.player;
    if (this.demo) this.autopilot();
    this.elapsed += step;
    this.msgTime -= step;
    this.penalty = Math.max(0, this.penalty - step);
    trafficTick(this.traffic, p.s, this.elapsed);
    const count = this.event.mode === "online" ? 0 : this.ai.length;
    for (let index = -1; index < count; index++) {
      const q = index < 0 ? p : this.ai[index];
      tickRider(q);
      if (q === p) this.advanceSwing(step);
      if (q.crash > 0) {
        q.crash = Math.max(0, q.crash - step);
        if (!q.crash) {
          if (q === p && this.crashes > 2) this.finish(0);
          else this.recover(q);
        }
        continue;
      }
      if (q !== p) {
        const ai = q as (typeof this.ai)[number];
        if (!ai.finished) this.think(ai);
        continue;
      }
      let a = drive(
        p,
        this.bike,
        this.keys,
        this.gear,
        this.manual,
        this.penalty,
        this.tilt,
      );
      if (this.gear !== a.gear) this.fx("shift");
      this.gear = a.gear;
      this.rpm = a.rpm;
      this.top = Math.max(this.top, p.v * 3.6);
      const lift = p.lifting
        ? 0.49 * clamp(p.v / 5)
        : p.boost && p.v < 16 && Math.abs(p.slide) < 0.05
          ? 0.21
          : 0;
      this.wheelie += (lift - this.wheelie) * (lift > 0 ? 0.11 : 0.15);
      if (a.edge) {
        const dir = Math.sign(p.x);
        p.x = dir * (width(p.s) + 0.94);
        if (!p.protect) {
          this.damage(p, 12 + p.v * 0.51, -dir);
          p.v *= 0.66;
        }
      }
      this.collide(p);
      this.danger += step * (p.v > 48 || (p.x > 1 && p.v > 21) ? 1 : -1);
      this.danger = Math.max(0, this.danger);
      if (this.danger > 7) {
        this.heatUp();
        this.danger = 0;
      }
      for (let c of this.pickups)
        if (
          !c.taken &&
          Math.abs(c.s - p.s) < 1.8 &&
          Math.abs(c.x - p.x) < 1.3
        ) {
          c.taken = true;
          p.nitro = Math.min(5, p.nitro + 2);
          this.message("Nitro +2s");
          this.fx("go");
        }
      for (let i = 0; i < this.ai.length + this.traffic.length; i++) {
        const o =
          i < this.ai.length ? this.ai[i] : this.traffic[i - this.ai.length];
        if (!o.passed && p.s > o.s && (!("dir" in o) || o.dir === 1)) {
          o.passed = true;
          if (this.elapsed - this.lastDamage > 1 && Math.abs(o.x - p.x) < 5.5) {
            this.passes++;
            p.nitro = Math.min(5, p.nitro + 0.45);
            this.message(
              this.event.mode === "solo"
                ? "Clean pass"
                : this.to - this.from === distance
                  ? "Clean pass  +20"
                  : "Clean pass",
            );
          }
        }
      }
      if (p.s >= this.gates[this.checkpoint]) {
        this.checkpoint++;
        this.fx("go");
        this.message(
          "Checkpoint " + this.checkpoint + " / " + this.gates.length,
        );
      }
    }
    this.police();
    if (p.s >= this.to && this.checkpoint === this.gates.length)
      this.finish(this.rank);
  }
}
