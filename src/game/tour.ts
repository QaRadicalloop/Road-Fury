import { bikes, gates, Result, sections } from "./config";

import { road } from "./route";
export function profile(id: number) {
  const { from, to } = routes[id];
  const xs = Array.from(
    { length: 201 },
    (_, i) => road(from + (i * (to - from)) / 200).c.x,
  );
  const lateral = xs.map((x, i) => x - xs[0] - ((xs[200] - xs[0]) * i) / 200);
  const min = Math.min(...lateral),
    range = Math.max(...lateral) - min || 1;
  return lateral.map((x, i) => [
    22 + 2.27 * i,
    131 - 0.36 * i - (76 * (x - min)) / range,
  ]);
}
export const stages = [
  { name: "Neon launch", weather: 1, level: 0, goal: 6, prize: 500 },
  { name: "Monsoon rush", weather: 3, level: 0, goal: 5, prize: 750 },
  { name: "Summit run", weather: 2, level: 1, goal: 4, prize: 1000 },
  { name: "Golden mile", weather: 1, level: 1, goal: 3, prize: 1250 },
  { name: "Pass champion", weather: 0, level: 2, goal: 2, prize: 2000 },
];
export const routes = [...sections, "Full pass"].map((name, i) => ({
  name,
  from: i < 4 ? gates[i - 1] || 0 : 0,
  to: gates[i] || 12000,
}));
export type EventSpec = {
  mode: "race" | "solo" | "career" | "demo" | "online";
  route: number;
  weather?: number;
};
export function targetTime(route: number, bike: number) {
  const { from, to } = routes[route];
  return Math.ceil(
    (((to - from) * 3.6) / bikes[bike].max) * (route === 2 ? 1.31 : 1.14) + 7,
  );
}
export function stars(r: Result) {
  const id = r.event?.route;
  if (
    id === undefined ||
    r.event?.mode !== "career" ||
    !r.rank ||
    r.rank > stages[id].goal
  )
    return 0;
  return r.rank === 1 ? (r.time <= targetTime(id, r.bike) ? 3 : 2) : 1;
}
export const nextStage = (scores: number[]) =>
  Math.min(stages.length - 1, scores.filter(Boolean).length);
export const sameEvent = (r: Result, spec: EventSpec) =>
  (r.event?.route ?? 4) === spec.route &&
  (r.event?.mode ?? "race") === spec.mode;
