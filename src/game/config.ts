export const bikes = [
  {
    name: "Astra 100",
    type: "Classic commuter",
    color: 0x20232b,
    max: 100,
    acc: 35,
    handling: 85,
    brake: 65,
    hp: 85,
    price: 0,
    base: 0.645,
    bar: 0.98,
    seat: 0.78,
  },
  {
    name: "Raiden R15",
    type: "Sport",
    color: 0x0949e9,
    max: 155,
    acc: 65,
    handling: 90,
    brake: 80,
    hp: 70,
    price: 5000,
    base: 0.674,
    bar: 0.91,
    seat: 0.83,
  },
  {
    name: "Bavaria RR",
    type: "Superbike",
    color: 0xf2f4fc,
    max: 299,
    acc: 95,
    handling: 85,
    brake: 95,
    hp: 75,
    price: 20000,
    base: 0.704,
    bar: 0.89,
    seat: 0.84,
  },
  {
    name: "Veloce V12",
    type: "Hyperbike",
    color: 0xf30b0b,
    max: 340,
    acc: 100,
    handling: 90,
    brake: 98,
    hp: 90,
    price: 50000,
    base: 0.746,
    bar: 0.87,
    seat: 0.81,
  },
];
export const sections = [
  "City Outskirts",
  "Countryside",
  "Mountain Road",
  "Final Highway",
];
export const distance = 12000,
  gates = [2000, 5000, 9000, 12000];
export const sector = (s: number) =>
  s < 2000 ? 0 : s < 5000 ? 1 : s < 9000 ? 2 : 3;
export const clamp = (n: number, lo = 0, hi = 1) =>
  Math.min(hi, Math.max(lo, n));
export const difficulties = ["Easy", "Medium", "Hard"];
export const qualities = ["Low", "Medium", "High", "Ultra"];
export function time(seconds: number) {
  const t = Math.floor(seconds * 100);
  return [Math.floor(t / 6000), Math.floor(t / 100) % 60, t % 100]
    .map((x) => String(x).padStart(2, "0"))
    .join(":");
}
export const awards = [2500, 1800, 1200, 700, 700, 700];
export const bonus = (
  rank: number,
  pass: number,
  hits: number,
  clean: boolean,
) =>
  rank
    ? (awards[rank - 1] ?? 300) + 20 * pass + 25 * hits + (clean ? 500 : 0)
    : 0;
export type Result = {
  event?: import("./tour").EventSpec;
  stageBonus?: number;
  id: string;
  bike: number;
  rank: number;
  time: number;
  top: number;
  avg: number;
  passes: number;
  hits: number;
  crashes: number;
  earned: number;
  previous: number;
  clean: boolean;
};
