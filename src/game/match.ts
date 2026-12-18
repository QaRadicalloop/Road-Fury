import { type Look, validLook, standard } from "./look";
import { Race } from "./race";
import { fighter, Rider } from "./physics";
import { clamp } from "./config";

export const clipDuration = 6;
export type Member = {
  id: string;
  name: string;
  bike: number;
  ready: boolean;
  look?: Look;
  manual: boolean;
};
export const validId = (s: unknown): s is string =>
  typeof s === "string" && /^[a-z0-9-]{1,64}$/i.test(s);
export const validMember = (m: any): m is Member =>
  validId(m?.id) &&
  (m.look === undefined || validLook(m.look)) &&
  typeof m.name === "string" &&
  m.name.trim().length > 0 &&
  Number.isInteger(m.bike) &&
  m.bike >= 0 &&
  m.bike < 4 &&
  typeof m.ready === "boolean" &&
  typeof m.manual === "boolean";
export const validRoster = (a: any): a is Member[] =>
  Array.isArray(a) &&
  a.length > 0 &&
  a.length <= 12 &&
  a.every(validMember) &&
  new Set(a.map((m) => m.id)).size === a.length;
const held = ["w", "a", "s", "d", " ", "shift", "f", "u"];
const actions = ["q", "e", "z", "x", "u", "r", "h", ",", "."];
export function input(r: Race, press: string[] = []) {
  return {
    type: "input",
    mask: held.reduce((n, k, i) => (r.keys.has(k) ? n | (1 << i) : n), 0),
    tilt: r.tilt,
    press,
  };
}
function grid(r: Race, players: Member[], me: number) {
  const opponents = players.filter((_, i) => i !== me);
  r.ai = r.ai.slice(0, opponents.length);
  r.look = players[me].look ?? standard;
  r.remoteLooks = opponents.map((o) => o.look ?? standard);
  r.remoteBikes = opponents.map((o) => o.bike);
  r.ai.forEach((o, i) => {
    o.name = opponents[i].name;
    o.style = 0;
  });
  const lanes = Math.min(players.length, 6);
  const x = ((me % 6) - (lanes - 1) / 2) * 1.65;
  Object.assign(r.player, fighter(r.from - 4 * Math.floor(me / 6), x));
  r.manual = players[me].manual;
  return r;
}
const stats = [
  "elapsed",
  "countdown",
  "gear",
  "rpm",
  "top",
  "passes",
  "hits",
  "crashes",
  "checkpoint",
  "wheelie",
  "position",
] as const;
const prototypeRider = fighter(0, 0);
const fields = Object.keys(prototypeRider) as (keyof Rider)[];
export type Frame = ReturnType<Match["snapshot"]>;

// Only the host integrates physics. Guests submit keys, never positions, ranks or coins.
export class Match {
  races: Race[];
  order: number[] = [];

  ticks = 0;
  last: number[];
  constructor(
    public players: Member[],
    route: number,
  ) {
    this.races = players.map((m, i) =>
      grid(
        new Race(m.bike, 1, 0, { mode: "online", route, weather: 1 }),
        players,
        i,
      ),
    );
    this.last = players.map(() => 0);
    this.races.forEach((r) => {
      const others = this.races.filter((other) => other !== r);
      r.strike = (target, n, side) => {
        const victim = others[r.ai.indexOf(target as Race["ai"][number])];
        if (!victim || victim.result) return;
        victim.damage(victim.player, n, side);
        victim.player.v *= n > 20 ? 0.78 : 0.9;
        victim.message(n > 20 ? "Kicked!" : "Bat hit!");
      };
    });
    this.sync();
  }
  private sync() {
    for (const r of this.races) {
      let k = 0;
      for (const other of this.races) {
        if (other === r) continue;
        const o = r.ai[k++];
        Object.assign(o, other.player);
        if (other.result) {
          o.protect = 100;
          o.s = o.prev = other.result.rank ? r.to + 40 : r.from - 100;
          o.passed = true;
        }
      }
      r.position =
        r.result?.rank ||
        1 +
          this.races.filter(
            (q) =>
              q !== r && (q.result ? !!q.result.rank : q.player.s > r.player.s),
          ).length;
    }
  }
  control(i: number, data: ReturnType<typeof input>) {
    const r = this.races[i];
    if (
      !r ||
      r.result ||
      !Number.isInteger(data.mask) ||
      !Number.isFinite(data.tilt) ||
      !Array.isArray(data.press)
    )
      return;
    this.last[i] = this.ticks;
    r.keys.clear();
    held.forEach((k, j) => {
      if (data.mask & (1 << j)) r.keys.add(k);
    });
    r.tilt = clamp(data.tilt, -1, 1);
    for (const k of data.press.slice(0, 6)) if (actions.includes(k)) r.press(k);
  }
  drop(i: number) {
    const r = this.races[i];
    if (r && !r.result) {
      r.finish(0);
      this.sync();
    }
  }
  tick() {
    this.ticks++;
    this.races.forEach((r, i) => {
      if (this.ticks - this.last[i] > 36) {
        r.keys.clear();
        r.tilt = 0;
      }
      if (r.result) return;
      r.update();
      const result = this.races[i].result;
      if (result) {
        if (result.rank) {
          this.order.push(i);
          result.rank = this.order.length;
        }
      }
    });

    this.sync();
  }
  get done() {
    return this.races.every((r) => r.result);
  }
  snapshot() {
    return {
      type: "frame",
      done: this.done,
      rows: this.races.map((r) => ({
        p: fields.map((f) => r.player[f]),
        s: stats.map((k) => r[k]),
        end: r.result?.rank ?? -1,
        clean: r.clean,
        msg: r.msgTime > 0 ? r.msg : "",
        taken: r.pickups.flatMap((p, i) => (p.taken ? [i] : [])),
      })),
    };
  }
}

export function validFrame(data: any, n: number): data is Frame {
  return (
    typeof data?.done === "boolean" &&
    Array.isArray(data.rows) &&
    data.rows.length === n &&
    data.rows.every((row: any) => {
      if (
        !row ||
        !Array.isArray(row.p) ||
        row.p.length !== fields.length ||
        !Array.isArray(row.s) ||
        row.s.length !== stats.length
      )
        return false;
      return (
        row.p.every((v: unknown, j: number) =>
          typeof prototypeRider[fields[j]] === "boolean"
            ? typeof v === "boolean"
            : typeof v === "number" &&
              Number.isFinite(v) &&
              Math.abs(v) < 20000,
        ) &&
        row.s.every(
          (v: unknown) =>
            typeof v === "number" && Number.isFinite(v) && v >= 0 && v < 100000,
        ) &&
        row.s[stats.indexOf("gear")] >= 1 &&
        row.s[stats.indexOf("gear")] <= 6 &&
        row.s[stats.indexOf("checkpoint")] <= 4 &&
        Number.isInteger(row.end) &&
        row.end >= -1 &&
        row.end <= n &&
        typeof row.msg === "string" &&
        row.msg.length < 100 &&
        typeof row.clean === "boolean" &&
        Array.isArray(row.taken) &&
        row.taken.length <= 44 &&
        row.taken.every((i: number) => Number.isInteger(i) && i >= 0 && i < 44)
      );
    })
  );
}

// Render a short interpolation between the last two host samples.
export function raceView(
  players: Member[],
  me: number,
  route: number,
  previous: number,
) {
  const r = grid(
    new Race(players[me].bike, 1, previous, {
      mode: "online",
      route,
      weather: 1,
    }),
    players,
    me,
  );
  const riders = players.map((_, i) =>
    i === me ? r.player : r.ai[i < me ? i : i - 1],
  );
  const goals = riders.map((q) => ({ ...q }));
  let initial = true;
  r.networkFrame = (dt) => {
    if (r.celebration)
      r.celebration.time = Math.min(clipDuration, r.celebration.time + dt);
    r.advanceSwing(dt);
    for (let i = 0; i < riders.length; i++) {
      const q = riders[i],
        g = goals[i],
        blend = 1 - Math.exp(-dt * 28);
      q.prev = q.s;
      q.px = q.x;
      q.s += (g.s - q.s) * blend;
      q.x += (g.x - q.x) * blend;
    }
  };
  function receive(frame: Frame) {
    const own = frame.rows[me];
    const old = r.countdown,
      gear = r.gear;
    stats.forEach((key, j) => (r[key] = own.s[j]));
    if (Math.ceil(old) !== Math.ceil(r.countdown))
      r.fx(r.countdown ? "tick" : "go");
    if (gear !== r.gear) r.fx("shift");
    const attack = own.p[fields.indexOf("attack")];
    if (Math.abs(Number(attack)) === 2 && !r.player.attack) r.fx("kick");
    r.clean = own.clean;
    if (own.msg && r.msg !== own.msg) r.message(own.msg);
    if (!own.msg) {
      r.msg = "";
      r.msgTime = 0;
    }
    for (const i of own.taken) r.pickups[i].taken = true;
    frame.rows.forEach((row, i) => {
      const q = riders[i],
        g = goals[i];
      if (i === me && Number(row.p[fields.indexOf("hit")]) > q.hit)
        r.fx("crash");
      fields.forEach((f, j) => {
        (g[f] as number | boolean) = row.p[j];
      });
      if (i !== me) {
        r.remoteLift[i < me ? i : i - 1] = row.s[stats.indexOf("wheelie")];
        if (row.end !== -1) g.s = row.end ? r.to + 40 : r.from - 100;
      }
      const snap = initial || Math.abs(q.s - g.s) > 15;
      const s = snap ? g.s : q.s,
        x = snap ? g.x : q.x;
      const localBat =
        i === me &&
        !!r.transmit &&
        (Math.abs(q.attack) === 1 || Math.abs(g.attack) === 1);
      const pose = localBat
        ? { attack: q.attack, anim: q.anim, batSide: q.batSide }
        : undefined;
      Object.assign(q, g, { s, x, prev: s, px: x }, pose);
    });
    initial = false;
    if (own.end > 0) {
      if (!r.celebration) {
        r.keys.clear();
        r.celebration = { time: 0, rank: own.end, remaining: 0 };
      }
      r.celebration.remaining = frame.rows.filter((row) => row.end < 0).length;
    }
    if (own.end >= 0 && !frame.done)
      r.message(
        own.end
          ? "Finished #" + own.end + " · Waiting for riders"
          : "DNF · Waiting for riders",
      );
    if (frame.done && own.end >= 0) {
      r.standings = players
        .map((m, i) => ({
          name: m.name,
          rank: frame.rows[i].end,
          time: frame.rows[i].s[stats.indexOf("elapsed")],
        }))
        .sort((a, b) => (a.rank || 13) - (b.rank || 13));
      r.player.s = goals[me].s;
      r.finish(own.end);
    }
  }
  return { r, receive };
}
