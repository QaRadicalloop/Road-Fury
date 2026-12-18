export const choices = {
  character: ["Male", "Female"],
  top: [
    "Crimson race jacket",
    "Alpine leather jacket",
    "Forest check shirt",
    "Sand utility shirt",
    "Ocean team T-shirt",
    "Sunset graphic T-shirt",
  ],
  pants: ["Black leather", "Indigo jeans", "Olive cargo"],
  shoes: ["Race boots", "Tan trail boots", "White high-tops"],
  accessory: ["Smoke visor", "Gold visor", "Ice visor"],
};
export const colors = {
  top: ["#e12235", "#eceff2", "#288b78", "#bb935f", "#1479dc", "#ff762c"],
  pants: ["#222630", "#325484", "#606741"],
  shoes: ["#24252c", "#ad6737", "#eceae4"],
  accessory: ["#242639", "#ffc547", "#4aceff"],
};
export type Look = Record<keyof typeof choices, number>;
export const parts = Object.keys(choices) as (keyof Look)[];
export const standard: Look = {
  character: 0,
  top: 0,
  pants: 0,
  shoes: 0,
  accessory: 0,
};
export function validLook(value: any): value is Look {
  return (
    !!value &&
    typeof value === "object" &&
    Object.keys(value).length === parts.length &&
    parts.every(
      (k) =>
        Number.isInteger(value[k]) &&
        value[k] >= 0 &&
        value[k] < choices[k].length,
    )
  );
}
export function savedLook() {
  try {
    const value = JSON.parse(localStorage.getItem("roadFury.look") || "null");
    if (validLook(value)) return value;
  } catch {}
  return standard;
}
export const previewRider: { look?: Look; bike: number } = { bike: 0 };
