import { sections, sector, time, distance } from "./config";

import { Track } from "./track";
import { state } from "./store";
const orange = "#ff561b",
  aqua = "#28e9ff",
  white = "#fff";
// Reuse the vignette, fixed typography and course trace at native HUD resolution.
let backing: HTMLCanvasElement | undefined,
  layout = "";
// One native-pixel tile per dashboard position. Only changing values
// need another text layout and shadow blur. Never cache arbitrary names.
const tiles = new Map<
  number,
  {
    image: HTMLCanvasElement;
    text: string;
    color: string;
    left: number;
    top: number;
  }
>();
export function hud(track: Track, w: number, h: number) {
  let cv = document.getElementById("hud") as HTMLCanvasElement;
  if (!cv) return;
  const d = Math.min(devicePixelRatio, track.budget ? 1 : 1.5),
    scale = Math.min(w / 1240, h / 690),
    W = w / scale,
    H = h / scale;
  if (cv.width !== Math.floor(w * d) || cv.height !== Math.floor(h * d)) {
    cv.width = w * d;
    cv.height = h * d;
  }
  let c = cv.getContext("2d")!,
    r = track.r,
    p = r.player,
    settings = state().data.settings;
  c.setTransform(d * scale, 0, 0, d * scale, 0, 0);
  c.clearRect(0, 0, W, H);
  function label(
    s: string,
    x: number,
    y: number,
    size: number,
    color = white,
    align: CanvasTextAlign = "left",
  ) {
    c.font = "italic 800 " + size + 'px "Barlow Condensed",sans-serif';
    c.textAlign = align;
    c.fillStyle = color;
    c.shadowBlur = 6;
    c.shadowColor = "#000";
    c.fillText(s, x, y);
    c.shadowBlur = 0;
  }
  function gauge(
    text: string,
    x: number,
    y: number,
    size: number,
    color = white,
    align: CanvasTextAlign = "left",
  ) {
    const key = x + 4096 * y;
    let tile = tiles.get(key);
    const ratio = d * scale;
    if (!tile || tile.text !== text || tile.color !== color) {
      c.font = "italic 800 " + size + 'px "Barlow Condensed",sans-serif';
      c.textAlign = align;
      const bounds = c.measureText(text);
      // Keep fractional glyph placement, with enough margin for the shadow.
      const left = Math.floor((x - bounds.actualBoundingBoxLeft) * ratio) - 16;
      const top = Math.floor((y - bounds.actualBoundingBoxAscent) * ratio) - 16;
      const width =
        Math.ceil((x + bounds.actualBoundingBoxRight) * ratio) - left + 16;
      const height =
        Math.ceil((y + bounds.actualBoundingBoxDescent) * ratio) - top + 16;
      const image = tile?.image ?? document.createElement("canvas");
      if (!tile || image.width < width) image.width = width;
      if (!tile || image.height < height) image.height = height;
      const live = c;
      c = image.getContext("2d")!;
      c.resetTransform();
      c.clearRect(0, 0, image.width, image.height);
      c.setTransform(ratio, 0, 0, ratio, -left, -top);
      label(text, x, y, size, color, align);
      c = live;
      tile = { image, text, color, left, top };
      tiles.set(key, tile);
    }
    c.resetTransform();
    c.drawImage(tile.image, tile.left, tile.top);
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
  }
  function rect(x: number, y: number, w: number, h: number, col: string) {
    c.fillStyle = col;
    c.fillRect(x, y, w, h);
  }
  function dot(x: number, y: number, rad: number, col: string) {
    c.beginPath();
    c.arc(x, y, rad, 0, 6.29);
    c.fillStyle = col;
    c.fill();
  }
  const touch = settings.touch || navigator.maxTouchPoints > 0;
  const solo = r.event.mode === "solo";
  const accent = "#ffc23e",
    dark = "#051222d9";
  const right = touch ? W * 0.5 + 202 : W - 37;
  const y = H - 76;
  const mx = touch ? W * 0.5 - 253 : 36;
  // Lateral course profile shared with the event screen.
  const map = (s: number) => {
    const i = Math.max(
      0,
      Math.min(200, Math.round((200 * (s - r.from)) / (r.to - r.from))),
    );
    const [x, y] = r.profile[i];
    return [mx + 4 + x * 0.382, H - 194 + y * 0.65] as const;
  };

  const key = [
    w,
    h,
    d,
    touch,
    r.event.mode,
    r.ai.length,
    r.from,
    r.to,
    r.gates.length,
    document.fonts.status,
  ].join();
  if (!backing || layout !== key) {
    layout = key;
    tiles.clear();
    backing ??= document.createElement("canvas");
    backing.width = cv.width;
    backing.height = cv.height;
    const live = c;
    c = backing.getContext("2d")!;
    c.setTransform(d * scale, 0, 0, d * scale, 0, 0);
    let fade = c.createLinearGradient(0, 0, 0, H);
    fade.addColorStop(0, "#000b");
    fade.addColorStop(0.23, "#0000");
    fade.addColorStop(0.66, "#0000");
    fade.addColorStop(1, "#0009");
    c.fillStyle = fade;
    c.fillRect(0, 0, W, H);
    label("ROAD", 30, 43, 29);
    label("FURY  3D", 93, 43, 29, accent);
    label(solo ? "TRIAL" : "POSITION", 32, 69, 15);
    if (!solo) label("/ " + (1 + r.ai.length), 91, 110, 23);
    label("GATES", 152, 69, 15);
    label("/ " + r.gates.length, 186, 110, 23);
    label("RACE TIME", W / 2, 35, 16, white, "center");
    c.beginPath();
    for (let j = 0; j <= 200; j++)
      c.lineTo(...map(r.from + ((r.to - r.from) * j) / 200));
    c.lineJoin = "round";
    c.strokeStyle = dark;
    c.lineWidth = 10;
    c.stroke();
    c.strokeStyle = "#d3e5ff";
    c.lineWidth = 3;
    c.stroke();
    rect(right - 222, y - 104, 222, 23, dark);
    label("KM/H", right - 2, y - 6, 21, white, "right");
    label("NITRO", right - 223, y + 49, 19, aqua);
    label("HP", mx, H - 31, 18);

    c = live;
  }
  c.resetTransform();
  c.drawImage(backing, 0, 0);
  c.setTransform(d * scale, 0, 0, d * scale, 0, 0);
  if (p.hit) rect(0, 0, W, H, "rgba(255,51,0," + p.hit * 0.52 + ")");
  if (p.boost && settings.speedFx)
    for (let i = 0; i < 70; i++) {
      let t = i * 7.615,
        frac = (i * 0.327 + r.elapsed * 2) % 1;
      c.strokeStyle = "#b6f7ff6b";
      c.lineWidth = 1.6;
      c.beginPath();
      for (let j of [0, 0.11])
        c.lineTo(
          W * 0.5 + Math.cos(t) * W * (0.29 + 0.36 * frac + j),
          H * 0.5 + Math.sin(t) * H * (0.34 + frac * 0.29 + j),
        );
      c.stroke();
    }
  const progress = Math.min(1, (p.s - r.from) / (r.to - r.from));
  gauge(
    solo ? "SOLO" : String(r.rank).padStart(2, "0"),
    30,
    110,
    solo ? 32 : 52,
    accent,
  );
  gauge(String(r.checkpoint), 150, 110, 48);
  label(time(r.elapsed), W / 2, 73, 39, white, "center");
  rect(W / 2 - 86, 87, 172, 4, "#fffa");
  rect(W / 2 - 86, 87, 172 * progress, 4, accent);
  gauge(
    (Math.max(0, r.to - p.s) / 1000).toFixed(2) + " KM LEFT",
    W / 2,
    113,
    17,
    white,
    "center",
  );
  gauge(
    "★".repeat(r.wanted) + "☆".repeat(3 - r.wanted),
    W - 38,
    103,
    23,
    r.wanted ? orange : white,
    "right",
  );
  if (!solo)
    gauge(
      "◉ " +
        Math.round(
          ((r.hits * 25 + r.passes * 20) * (r.to - r.from)) / distance,
        ),
      W - 138,
      103,
      22,
      accent,
      "right",
    );
  const drawn: number[][] = [];
  for (let q of track.labels) {
    let x = ((q.x + 1) * W) / 2,
      y = ((1 - q.y) * H) / 2;
    if (y < 109 || (r.countdown > 0 && Math.abs(x - W * 0.5) < 58)) continue;
    if (
      drawn.some(
        ([a, b]) =>
          Math.abs(a - x) < (r.networkFrame ? 150 : 64) && Math.abs(b - y) < 27,
      )
    )
      continue;
    drawn.push([x, y]);
    c.save();
    c.beginPath();
    c.rect(x - 74, y - 20, 148, 25);
    c.clip();
    const line = q.name;
    c.font = 'italic 800 16px "Barlow Condensed",sans-serif';
    const width = c.measureText(line).width;
    if (width <= 148) label(line, x, y, 16, white, "center");
    else {
      const span = width - 148;
      const offset = Math.min(
        span,
        Math.max(0, ((r.elapsed * 44) % (span + 92)) - 46),
      );
      label(line, x - 74 - offset, y, 16);
    }
    c.restore();
    rect(x - 26, y + 5, 52, 4, "#191919");
    rect(x - 26, y + 5, q.hp * 0.52, 4, orange);
  }

  gauge(
    Math.round((12000 * r.rpm) / 100) * 100 + " RPM",
    right - 216,
    y - 87,
    14,
  );
  for (let i = 0; i < 23; i++) {
    rect(
      right - 148 + 6.35 * i,
      y - 98,
      4.3,
      11,
      i / 23 <= r.rpm ? (i >= 20 ? orange : accent) : "#fff4",
    );
  }
  gauge(
    String(Math.round(p.v * 3.6)).padStart(3, "0"),
    right - 59,
    y,
    97,
    white,
    "right",
  );
  rect(right - 48, y - 66, 47, 35, accent);
  gauge(String(r.gear), right - 25, y - 39, 30, "#101824", "center");

  for (let i = 0; i < 20; i++)
    rect(
      right - 222 + i * 11.1,
      y + 15,
      9,
      10,
      i / 20 < p.nitro / 5 ? aqua : "#ffffff4a",
    );

  gauge(Math.round(p.nitro * 20) + "%", right, y + 49, 19, white, "right");

  rect(mx + 30, H - 44, 154, 10, dark);
  rect(mx + 30, H - 44, p.health * 1.54, 10, p.health < 32 ? orange : accent);
  gauge(sections[sector(p.s)].toUpperCase(), mx, H - 63, 19, white);
  for (const q of r.ai) dot(...map(q.s), 4, aqua);
  for (const q of r.cops.slice(0, r.wanted)) dot(...map(q.s), 4, orange);
  dot(...map(r.to), 5, white);
  dot(...map(p.s), 9, dark);
  dot(...map(p.s), 6, accent);
  const controls = document.querySelector<HTMLElement>(".stunts");
  if (controls) {
    controls.children[0].classList.toggle("held", r.keys.has("f"));
    controls.children[1].classList.toggle("held", p.lifting);
  }
  const mirror = document.querySelector(".mirrorSwitch span");
  const caption =
    ["Rear", "Left", "Right"][r.mirror] + (touch ? "  ↻" : " · M");
  if (mirror && mirror.textContent !== caption) mirror.textContent = caption;
  const msg =
    r.countdown > 0
      ? String(Math.ceil(r.countdown))
      : r.elapsed < 0.78
        ? "GO!"
        : r.msgTime > 0
          ? r.msg.toUpperCase()
          : "";
  if (r.countdown > 0) {
    const n = Math.ceil(r.countdown);
    rect(W / 2 - 74, H * 0.228, 148, 50, dark);
    for (let i = 0; i < 3; i++)
      dot(
        W * 0.5 + (i - 1) * 45,
        H * 0.228 + 25,
        14,
        i < n ? "#ff4423" : "#3c4556",
      );
    label(String(n), W * 0.5, H * 0.455, 114, white, "center");
    label(
      r.event.mode.toUpperCase() + "   /   " + (r.to - r.from) / 1000 + " KM",
      W * 0.5,
      H * 0.51,
      22,
      accent,
      "center",
    );
  } else if (msg)
    label(
      msg,
      W * 0.5,
      H * (r.elapsed < 0.78 ? 0.436 : 0.25),
      r.elapsed < 0.78 ? 123 : 33,
      r.elapsed < 0.78 ? aqua : accent,
      "center",
    );
  if (!r.countdown && !p.crash && (Math.abs(p.slide) > 0.18 || p.lifting))
    label(
      p.lifting ? "WHEELIE  +5%" : "DRIFT",
      W * 0.5,
      H * 0.77,
      27,
      p.lifting ? aqua : accent,
      "center",
    );
  if (p.crash)
    label(
      "CRASH   " + p.crash.toFixed(1),
      W / 2,
      H * 0.5,
      54,
      orange,
      "center",
    );
}
