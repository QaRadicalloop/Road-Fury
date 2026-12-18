import { back, orbit, state, start } from "./store";
import { unlock } from "./audio";
import { clamp } from "./config";
export const inputs = new Map<number, string>();
export function clear() {
  inputs.clear();
  const r = state().race;
  r?.keys.clear();
  if (r) r.tilt = 0;
}
const key = (k: string) =>
  (
    ({
      arrowup: "w",
      arrowdown: "s",
      arrowleft: "a",
      arrowright: "d",
    }) as Record<string, string>
  )[k] || k;
export function bind() {
  window.addEventListener("pointerdown", unlock);
  window.addEventListener("keydown", (e) => {
    if (!e.repeat) void unlock();
    const { page, race } = state(),
      k = key(e.key.toLowerCase());
    if (k === "escape" && !e.repeat) {
      back();
      return;
    }
    if (
      page === "menu" &&
      k === "enter" &&
      !e.repeat &&
      state().ready &&
      document.activeElement === document.body
    ) {
      start();
      return;
    }
    if (
      page === "race" &&
      race &&
      !race.celebration &&
      !race.demo &&
      !e.ctrlKey &&
      !e.metaKey
    ) {
      if ([" ", "w", "s", "a", "d"].includes(k)) e.preventDefault();
      if (!e.repeat) race.press(k);
    }
  });
  window.addEventListener("keyup", (e) =>
    state().race?.keys.delete(key(e.key.toLowerCase())),
  );
  window.addEventListener("blur", () => {
    clear();
    orbit.drag = false;
    if (state().page === "race" && !state().race?.networkFrame) back();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      clear();
      if (state().page === "race" && !state().race?.networkFrame) back();
    }
  });
  window.addEventListener("deviceorientation", (e) => {
    let { race, data, page } = state();
    if (race && page === "race" && data.settings.tilt)
      race.tilt = clamp(
        ((e.beta || 0) / 23) * (screen.orientation?.angle === 270 ? -1 : 1),
        -1,
        1,
      );
  });
}
