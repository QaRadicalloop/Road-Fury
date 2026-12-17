import { decode, fresh, defaults } from "./store";
import { bikes } from "./config";

type Save = ReturnType<typeof fresh>;
export function backup(data: Save) {
  return JSON.stringify(
    {
      game: "road-fury-3d",
      format: 1,
      savedAt: new Date().toISOString(),
      data,
    },
    null,
    2,
  );
}
const nat = (v: unknown) => Number.isSafeInteger(v) && Number(v) >= 0;
const positive = (v: unknown) =>
  typeof v === "number" && Number.isFinite(v) && v >= 0;
const bike = (v: unknown) => nat(v) && Number(v) < bikes.length;
export function restore(text: string): Save {
  const file = JSON.parse(text),
    d = file?.data;
  if (
    file?.game !== "road-fury-3d" ||
    file.format !== 1 ||
    d?.version !== 1 ||
    !nat(d.coins) ||
    !nat(d.races) ||
    !nat(d.wins) ||
    d.wins > d.races ||
    !positive(d.top) ||
    !positive(d.best) ||
    !Array.isArray(d.owned) ||
    !d.owned.includes(0) ||
    !d.owned.every(bike) ||
    new Set(d.owned).size !== d.owned.length ||
    !d.owned.includes(d.selected) ||
    !Array.isArray(d.stars) ||
    d.stars.length !== fresh().stars.length ||
    !d.stars.every((n: number) => nat(n) && n <= 3) ||
    !d.settings ||
    !Object.keys(defaults).every(
      (k) =>
        typeof d.settings[k] === typeof defaults[k as keyof typeof defaults],
    ) ||
    !Array.isArray(d.history) ||
    d.history.length > 100 ||
    !d.history.every(
      (r: any) =>
        typeof r?.id === "string" &&
        bike(r.bike) &&
        positive(r.time) &&
        nat(r.rank) &&
        r.rank <= 12 &&
        nat(r.earned) &&
        positive(r.top) &&
        positive(r.avg) &&
        nat(r.hits) &&
        nat(r.crashes) &&
        nat(r.passes) &&
        positive(r.previous) &&
        typeof r.clean === "boolean" &&
        (!r.event ||
          (["race", "solo", "online", "career"].includes(r.event.mode) &&
            nat(r.event.route) &&
            r.event.route <= 4)),
    )
  )
    throw Error("Invalid backup");
  const checked = decode(JSON.stringify(d));
  if (
    Object.keys(defaults).some(
      (k) => checked.settings[k as keyof typeof defaults] !== d.settings[k],
    )
  )
    throw Error("Invalid settings");
  return checked;
}
