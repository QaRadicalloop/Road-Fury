import { create } from "zustand";
import { bikes, Result } from "./config";
import { EventSpec, nextStage, sameEvent, stages, stars } from "./tour";
import { Race } from "./race";
export const storageKey = "roadFury.v1";
export const defaults = {
  weather: 0,
  quality:
    typeof navigator !== "undefined" &&
    (navigator.hardwareConcurrency <= 4 || navigator.maxTouchPoints > 1)
      ? 1
      : 2,
  resolution: 100,
  fps: false,
  adaptive: true,
  shake: true,
  speedFx: true,
  manual: false,
  touch: false,
  tilt: false,
  size: 100,
  opacity: 68,
  master: 72,
  engine: 64,
  music: 32,
  effects: 68,
  difficulty: 1,
  mute: false,
};
export type Settings = typeof defaults;
export const fresh = () => ({
  version: 1,
  stars: stages.map(() => 0),
  coins: 0,
  owned: [0],
  selected: 0,
  best: 0,
  wins: 0,
  races: 0,
  top: 0,
  history: [] as Result[],
  settings: { ...defaults },
});
type Save = ReturnType<typeof fresh>;
export function decode(str: string | null) {
  const d = fresh();
  try {
    const data = JSON.parse(str || "{}");
    if (data.version !== 1) return d;
    for (const k of ["coins", "best", "wins", "races", "top"] as const)
      if (Number.isFinite(data[k]) && data[k] >= 0) d[k] = data[k];
    for (let i = 0; i < stages.length; i++) {
      const n = data.stars?.[i];
      if (!Number.isInteger(n) || n < 1 || n > 3) break;
      d.stars[i] = n;
    }
    if (Array.isArray(data.owned))
      d.owned = [0, 1, 2, 3].filter((i) => !i || data.owned.includes(i));
    if (d.owned.includes(data.selected)) d.selected = data.selected;
    if (Array.isArray(data.history))
      d.history = data.history
        .filter(
          (v: any) =>
            typeof v?.id === "string" &&
            bikes[v.bike] &&
            Number.isFinite(v.time),
        )
        .slice(0, 100);
    for (let k of Object.keys(defaults) as (keyof Settings)[]) {
      const val = data.settings?.[k];
      const maxima: Partial<Record<keyof Settings, number>> = {
        weather: 3,
        quality: 3,
        difficulty: 2,
        resolution: 150,
        size: 150,
      };
      if (
        typeof defaults[k] === "boolean"
          ? typeof val === "boolean"
          : Number.isInteger(val) && val >= 0 && val <= (maxima[k] ?? 100)
      )
        Object.assign(d.settings, { [k]: val });
    }
    d.settings.size = Math.max(60, d.settings.size);
    d.settings.resolution = Math.max(50, d.settings.resolution);
    d.settings.opacity = Math.max(20, d.settings.opacity);
  } catch {
    return fresh();
  }
  return d;
}
export function purchase(d: Save, i: number): Save {
  if (!bikes[i] || d.owned.includes(i) || d.coins < bikes[i].price) return d;
  return { ...d, owned: [...d.owned, i], coins: d.coins - bikes[i].price };
}
export function reward(d: Save, r: Result): Save {
  if (r.event?.mode === "demo" || d.history.some((o) => o.id === r.id))
    return d;
  return {
    ...d,
    stars: d.stars.map((n, i) =>
      i === r.event?.route ? Math.max(n, stars(r)) : n,
    ),
    coins: d.coins + r.earned,
    history: [r, ...d.history].slice(0, 100),
    wins: d.wins + +(r.rank === 1 && r.event?.mode !== "solo"),
    races: d.races + 1,
    top: Math.max(r.top, d.top),
    best:
      r.rank && (!r.event || (r.event.route === 4 && r.event.mode === "race"))
        ? Math.min(d.best || Infinity, r.time)
        : d.best,
  };
}
export type Page =
  | "online"
  | "menu"
  | "career"
  | "quick"
  | "garage"
  | "settings"
  | "help"
  | "stats"
  | "race"
  | "pause"
  | "result";
function read() {
  try {
    return decode(localStorage.getItem(storageKey));
  } catch {
    return fresh();
  }
}
type State = {
  data: Save;
  page: Page;
  preview: number;
  race?: Race;
  progress: number;
  preparingRace: boolean;
  ready: boolean;
  error: string;
  saveError: boolean;
};
export const useStore = create<State>(() => ({
  data: read(),
  page: "menu",
  preview: 3,
  progress: 0,
  preparingRace: false,
  ready: false,
  error: "",
  saveError: false,
}));
export const state = useStore.getState,
  set = useStore.setState;
export function persist(data: Save) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(data));
    set({ saveError: false });
  } catch {
    set({ saveError: true });
  }
  set({ data });
}
export const configure = (s: Partial<Settings>) =>
  persist({ ...state().data, settings: { ...state().data.settings, ...s } });
export const buy = (i: number) => persist(purchase(state().data, i));
export const select = (i: number) => {
  if (state().data.owned.includes(i)) persist({ ...state().data, selected: i });
};
export const reset = () => {
  persist(fresh());
  go("menu");
};
export function go(page: Page, preview = state().data.selected) {
  const r = state().race;
  r?.keys.clear();
  if (r) r.tilt = 0;
  set({
    page,
    preview,
    race: ["menu", "garage", "career", "quick", "online"].includes(page)
      ? undefined
      : r,
  });
}
export function start() {
  const old = state().race;
  launch(old?.event ?? { mode: "race", route: 4 }, old?.difficulty);
}
export function launch(
  spec: EventSpec,
  difficulty = state().data.settings.difficulty,
  bike = state().data.selected,
) {
  const d = state().data,
    career = spec.mode === "career",
    demo = spec.mode === "demo";
  if (!demo && !d.owned.includes(bike)) return;
  if (career) {
    if (spec.route > nextStage(d.stars)) return;
    spec = { ...spec, weather: stages[spec.route].weather };
    difficulty = stages[spec.route].level;
  }
  const previous =
    spec.mode === "race" && spec.route === 4
      ? d.best
      : d.history.reduce(
          (best, r) =>
            sameEvent(r, spec) && r.rank && (!best || best > r.time)
              ? r.time
              : best,
          0,
        );
  if (!demo && d.selected !== bike) select(bike);
  const race = new Race(
    bike,
    difficulty,
    previous,
    spec,
    !!d.stars[spec.route],
  );
  race.manual = !demo && d.settings.manual;
  set({ race, page: "race" });
}
export function complete(r: Result) {
  if (state().race?.demo) {
    go("menu");
    return;
  }
  persist(reward(state().data, r));
  if (!state().race?.celebration) go("result");
}
export function back() {
  const { page, race } = state();
  if (page === "race" && race?.celebration) return;
  if (race?.demo) {
    go("menu");
    return;
  }
  go(
    page === "race"
      ? "pause"
      : page === "pause"
        ? "race"
        : race && page !== "result"
          ? "pause"
          : "menu",
  );
}
export const orbit = { angle: 0, zoom: 1, drag: false };
