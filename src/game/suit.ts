import * as T from "three";
import { commitment, kneePose } from "./corner";
import { colors, type Look } from "./look";
import { hash } from "./route";

// Sections are height, front-to-back radius, half-width and an optional fore/aft offset.
type Section = [number, number, number, number?];
function shell(rows: Section[], steps = 28, start = 0, arc = Math.PI * 2) {
  const pos: number[] = [],
    uv: number[] = [],
    ix: number[] = [];
  const bottom = rows[0][0],
    height = rows[rows.length - 1][0] - bottom;
  rows.forEach(([y, d, w, x = 0], j) => {
    for (let i = 0; i <= steps; i++) {
      const u = i / steps,
        a = start + arc * u;
      pos.push(x + Math.cos(a) * d, y, Math.sin(a) * w);
      uv.push(1 - u, (y - bottom) / height);
      const k = pos.length / 3 - 1,
        n = steps + 1;
      if (i && j) ix.push(k - n - 1, k - 1, k, k - n - 1, k, k - n);
    }
  });
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}
const jacket = shell([
  [-0.074, 0.079, 0.116],
  [-0.04, 0.135, 0.158],
  [0.003, 0.138, 0.167],
  [0.052, 0.119, 0.152],
  [0.115, 0.126, 0.163, -0.008],
  [0.19, 0.145, 0.182, -0.008],
  [0.275, 0.158, 0.198, -0.012],
  [0.345, 0.171, 0.211, -0.01],
  [0.399, 0.146, 0.223],
  [0.434, 0.131, 0.199],
  [0.467, 0.105, 0.13],
  [0.477, 0.073, 0.089],
]);
// Mold the back protector into the jacket, retaining the leather and number UVs.
const back = jacket.getAttribute("position");
for (let i = 0; i < back.count; i++) {
  const depth = Math.max(0, -back.getX(i) / 0.18);
  const t = (back.getY(i) - 0.319) / 0.123;
  back.setX(i, back.getX(i) - 0.065 * depth ** 5 * Math.exp(-t * t));
}
jacket.computeVertexNormals();
const helmet = shell(
  [
    [-0.133, 0.07, 0.083, 0.04],
    [-0.126, 0.135, 0.12, 0.048],
    [-0.09, 0.174, 0.144, 0.025],
    [-0.063, 0.179, 0.15, 0.018],
    [-0.014, 0.175, 0.155, 0.006],
    [0.059, 0.162, 0.15, -0.003],
    [0.106, 0.139, 0.124, -0.007],
    [0.14, 0.094, 0.087, -0.008],
    [0.158, 0.05, 0.049, -0.008],
    [0.165, 0.002, 0.002],
  ],
  44,
);
const visor = shell(
  [
    [-0.067, 0.181, 0.154, 0.021],
    [-0.048, 0.187, 0.159, 0.017],
    [0.012, 0.184, 0.16, 0.009],
    [0.066, 0.169, 0.149, 0],
    [0.078, 0.162, 0.142, 0],
  ],
  32,
  -1.48,
  2.96,
);
const leg = shell(
  [
    [-0.57, 0.47, 0.48],
    [-0.47, 0.81, 0.76],
    [-0.32, 0.97, 0.94],
    [-0.16, 1, 0.99],
    [0.08, 1.05, 1],
    [0.28, 0.96, 0.91],
    [0.43, 0.84, 0.81],
    [0.52, 0.62, 0.58],
    [0.56, 0.34, 0.29],
  ],
  14,
);
const arm = shell(
  [
    [-0.58, 0.34, 0.34],
    [-0.48, 0.79, 0.8],
    [-0.33, 0.99, 1],
    [-0.14, 1.04, 1.01],
    [0.07, 0.92, 0.95],
    [0.18, 0.88, 0.87],
    [0.26, 0.93, 0.92],
    [0.36, 0.81, 0.79],
    [0.49, 0.72, 0.73],
    [0.56, 0.5, 0.49],
  ],
  14,
);
const boot = shell(
  [
    [-0.055, 0.115, 0.052, 0.036],
    [-0.043, 0.139, 0.058, 0.034],
    [-0.005, 0.143, 0.064, 0.033],
    [0.031, 0.122, 0.065, 0.024],
    [0.055, 0.091, 0.056, -0.004],
    [0.092, 0.073, 0.061, -0.024],
    [0.105, 0.06, 0.055, -0.02],
  ],
  16,
);
const ball = new T.SphereGeometry(1, 16, 10);
const badge = new T.MeshStandardMaterial({
  color: 0xd7dce2,
  metalness: 0.24,
  roughness: 0.39,
});
const seam = new T.MeshStandardMaterial({ color: 0x080a10, roughness: 0.64 });
const carbon = new T.MeshStandardMaterial({
  color: 0x1b1e26,
  roughness: 0.46,
  metalness: 0.15,
});
const gasket = shell(
  [
    [-0.073, 0.182, 0.154, 0.021],
    [-0.064, 0.185, 0.156, 0.021],
    [0.068, 0.17, 0.15, 0],
    [0.085, 0.16, 0.142, 0],
  ],
  36,
  -1.51,
  3.02,
);
const crown = shell(
  [
    [0.081, 0.165, 0.145, 0],
    [0.103, 0.145, 0.128, -0.003],
    [0.12, 0.128, 0.113, -0.006],
  ],
  20,
  -0.41,
  0.82,
);
const shield = new T.MeshPhysicalMaterial({
  color: 0x151e25,
  metalness: 0.86,
  roughness: 0.1,
  clearcoat: 1,
  iridescence: 0.42,
  iridescenceIOR: 1.36,
});
// Small grain and flex folds shared by all racing leathers.
let leather: T.DataTexture | undefined;
function leathers() {
  if (leather) return leather;
  const w = 256,
    data = new Uint8Array(w * w);
  for (let y = 0; y < w; y++)
    for (let x = 0; x < w; x++) {
      const a = (x * Math.PI) / 128;
      const crease = Math.sin(
        y * 0.49 + 2 * Math.cos(a * 2) + Math.sin(a * 3 + y * 0.08),
      );
      data[y * w + x] =
        118 +
        58 * (hash(y * w + x) - 0.5) +
        32 * crease * Math.pow(Math.abs(Math.cos(y * 0.041)), 6);
    }
  leather = new T.DataTexture(data, w, w, T.RedFormat);
  leather.wrapS = leather.wrapT = T.RepeatWrapping;
  leather.generateMipmaps = true;
  leather.magFilter = T.LinearFilter;
  leather.minFilter = T.LinearMipmapLinearFilter;
  leather.needsUpdate = true;
  return leather;
}
const kits = new Map<string, ReturnType<typeof kit>>();
const fitted = jacket.clone();
const vertices = fitted.getAttribute("position");
for (let i = 0; i < vertices.count; i++) {
  const y = vertices.getY(i),
    waist = Math.exp(-((y - 0.12) ** 2) / 0.009);
  vertices.setZ(i, vertices.getZ(i) * (0.94 - 0.13 * waist));
  vertices.setX(i, vertices.getX(i) * (0.94 - 0.06 * waist));
}
fitted.computeVertexNormals();
const lenses = colors.accessory.map((color) => {
  const mat = shield.clone();
  mat.color.set(color);
  return mat;
});
// Share individual fabrics across all combinations, including rematches.
const fabrics = new Map<string, T.MeshStandardMaterial>();
const trims = colors.top.map(
  (color) => new T.MeshStandardMaterial({ color, roughness: 0.35 }),
);
function kit(color: number, num: number, look?: Look) {
  const tone = "#" + new T.Color(color).getHexString(),
    contrast = color === 0x0949e9 ? "#ddff2a" : "#f3f5ff";
  function cloth(type: "chest" | "helmet" | "sleeve" | "leg" | "boot") {
    const part = type === "leg" ? "pants" : type === "boot" ? "shoes" : "top";
    const key = type + look?.[part];
    if (look && fabrics.has(key)) return fabrics.get(key)!;
    const cv = document.createElement("canvas");
    cv.width = cv.height = 512;
    const c = cv.getContext("2d")!;
    const box = (x: number, y: number, w: number, h: number, col: string) => {
      c.fillStyle = col;
      c.fillRect(x, y, w, h);
    };
    const path = (a: number[], col: string) => {
      c.fillStyle = col;
      c.beginPath();
      for (let i = 0; i < a.length; i += 2) c.lineTo(a[i], a[i + 1]);
      c.closePath();
      c.fill();
    };
    const words = (
      txt: string,
      x: number,
      y: number,
      n: number,
      col: string,
      w = 220,
    ) => {
      c.font = "italic 900 " + n + 'px "Arial Black",Arial';
      c.textAlign = "center";
      c.lineWidth = 2;
      c.strokeStyle = col;
      c.fillStyle = col;
      c.strokeText(txt, x, y, w);
      c.fillText(txt, x, y, w);
    };
    box(0, 0, 512, 512, "#15181f");
    const number = String(num).padStart(2, "0");
    if (type === "chest") {
      box(0, 0, 512, 74, tone);
      for (let i = 0; i < 2; i++) {
        c.save();
        if (i) {
          c.translate(512, 0);
          c.scale(-1, 1);
        }
        path([0, 66, 130, 48, 241, 135, 178, 360, 119, 455, 52, 336], tone);
        path(
          [132, 47, 226, 111, 183, 155, 103, 126, 61, 199, 79, 92],
          contrast,
        );
        path([183, 154, 219, 162, 172, 338, 126, 416, 153, 304], contrast);
        path([103, 134, 155, 161, 110, 348, 69, 321], "#11151d");
        box(0, 20, 6, 445, "#55565e");
        box(73, 177, 58, 8, contrast);
        c.restore();
      }
      box(158, 172, 196, 166, "#10121a");
      words("R O A D", 256, 111, 31, "white", 151);
      words("FURY", 256, 160, 54, contrast, 185);
      words(number, 256, 295, 139, "#f4f6f9", 159);
      for (let j = 0; j < 10; j++) box(175, 346 + j * 7, 162, 3, "#353841");
      box(0, 423, 512, 12, tone);
      words("RACING", 256, 471, 31, "white", 148);
    } else if (type === "helmet") {
      box(0, 0, 512, 512, tone);
      for (let j = 0; j < 2; j++) {
        c.save();
        if (j) {
          c.translate(512, 0);
          c.scale(-1, 1);
        }
        path(
          [0, 0, 127, 0, 223, 198, 256, 242, 256, 387, 150, 302, 35, 113],
          "#0d121a",
        );
        path([144, 0, 193, 0, 242, 236, 165, 151], contrast);
        path([68, 162, 210, 349, 150, 310, 56, 261], "#e1e6ef");
        path([82, 274, 225, 413, 132, 386, 0, 467], "#151921");
        box(0, 455, 256, 14, contrast);
        c.restore();
      }
      box(245, 0, 22, 221, contrast);
      box(250, 0, 12, 213, "#15191d");
      words(number, 256, 337, 101, "#fff", 94);
      words("R F", 256, 394, 33, contrast);
      box(0, 483, 512, 29, "#090a0c");
    } else {
      const foot = type === "boot";
      for (let j = 0; j < 3; j++) {
        let y = j * 164 + 32;
        path(
          [0, y, 316, y - 26, 512, y, 512, y + 44, 306, y + 21, 0, y + 44],
          j === 1 ? "#2a303b" : tone,
        );
        box(0, y + 48, 512, 9, contrast);
      }
      if (type === "sleeve") {
        box(0, 286, 512, 118, tone);
        words("FURY", 256, 379, 89, "#fff");
      }
      if (type === "leg") {
        box(0, 0, 512, 92, "#0e111b");
        box(0, 94, 512, 14, tone);
      }
      if (foot) {
        box(0, 387, 512, 125, "#0e1016");
        box(0, 406, 512, 15, contrast);
      }
    }
    if (num === 70 && type !== "helmet") {
      box(0, 0, 512, 512, "#151921");
      if (type === "chest") {
        for (let side = 0; side < 2; side++) {
          c.save();
          if (side) {
            c.translate(512, 0);
            c.scale(-1, 1);
          }
          path(
            [0, 0, 184, 0, 203, 57, 166, 113, 90, 163, 46, 133, 8, 119],
            "#0b0d12",
          );
          path([68, 95, 113, 12, 200, 48, 223, 109, 166, 80, 99, 139], tone);
          path([76, 110, 128, 53, 198, 82, 212, 101, 140, 75], contrast);
          path(
            [98, 155, 157, 114, 191, 164, 150, 307, 111, 397, 86, 364],
            "#252b33",
          );
          path([161, 124, 180, 154, 133, 342, 110, 375, 148, 262], tone);
          box(0, 12, 5, 460, "#404047");
          box(61, 168, 52, 12, "#e1e8ee");
          for (let j = 0; j < 12; j++) box(162, 351 + j * 6, 94, 3, "#080a0e");
          c.restore();
        }
        words("FURY", 256, 104, 52, "#eef1f3", 126);
        words("R A C I N G", 256, 134, 18, tone, 119);
        words(number, 256, 282, 142, "#dee3e8", 155);
        box(0, 429, 512, 9, tone);
        words("A P E X", 256, 475, 29, "#babeca", 106);
      } else {
        for (let j = 0; j < 10; j++) {
          const y = 85 + j * 9;
          path(
            [0, y, 260, y + 21, 512, y, 512, y + 5, 260, y + 26, 0, y + 5],
            "#30333a",
          );
        }
        path(
          [
            0, 209, 185, 158, 360, 231, 512, 209, 512, 226, 362, 259, 185, 171,
            0, 226,
          ],
          tone,
        );
        box(0, 51, 512, 9, "#dbdee4");
        box(0, 392, 512, 7, "#5f636a");
        box(0, 407, 512, 57, "#080a0f");
        if (type === "boot") box(0, 393, 512, 13, tone);
        for (const x of [126, 381])
          words(
            type === "boot" ? "RF" : type === "leg" ? "RACING" : "FURY",
            x,
            342,
            55,
            "#d7dce2",
            130,
          );
      }
      for (let x = 12; x < 505; x += 7)
        for (let y = 195; y < 387; y += 7)
          if (x < 79 || x > 433 || (Math.abs(x - 256) < 57 && type !== "chest"))
            box(x, y, 2, 3, "#020309ac");
    }
    if (type === "helmet" && num === 70) {
      for (let side = 0; side < 2; side++) {
        c.save();
        if (side) {
          c.translate(512, 0);
          c.scale(-1, 1);
        }
        path([0, 0, 142, 0, 80, 223, 5, 194], "#10141c");
        path([9, 0, 77, 0, 45, 139, 6, 199, 32, 96], "#f7fafb");
        path([88, 0, 112, 0, 83, 142, 61, 182, 51, 196], "#e02416");
        path(
          [114, 38, 180, 140, 111, 98, 165, 175, 110, 154, 89, 210],
          "#e5e9ed",
        );
        path([0, 383, 105, 320, 147, 378, 19, 468, 97, 386], "#12151e");
        path([3, 388, 62, 359, 67, 369, 5, 407], "#f1f6f8");
        c.restore();
      }
    }
    if (look && type !== "helmet") {
      const base = colors[part][look[part]];
      if (part === "top" && look.top >= 2) {
        box(0, 0, 512, 512, base);
        if (look.top === 2) {
          for (let i = 0; i < 512; i += 64) {
            box(i, 0, 28, 512, "#05121e73");
            box(0, i, 512, 28, "#05121e73");
            box(i + 41, 0, 2, 512, "#efddbbac");
            box(0, i + 41, 512, 2, "#efddbbac");
          }
        }
        if (look.top < 4) {
          box(0, 0, 10, 512, "#0004");
          for (let i = 52; i < 500; i += 60) box(2, i, 6, 8, "#efe9de");
          if (type === "chest") {
            path([98, 88, 256, 125, 414, 88, 409, 22, 102, 22], "#0003");
            for (const x of [32, 418]) {
              box(x, 150, 62, 95, "#0003");
              box(x, 150, 62, 24, "#0004");
              box(x + 28, 163, 6, 7, "#ddd");
            }
          }
        } else {
          if (type === "sleeve") {
            box(0, 180, 512, 332, "#171c29");
            box(0, 154, 512, 12, "#fff");
          } else {
            path([0, 347, 512, 126, 512, 222, 0, 443], "#121c30");
            path([0, 451, 512, 230, 512, 248, 0, 469], "#fff");
            words(look.top === 4 ? "RACING" : "FURY", 256, 185, 56, "#fff");
          }
        }
        box(0, 480, 512, 12, "#0004");
      } else if (part !== "top") {
        box(0, 0, 512, 512, base);
        if (type === "leg") {
          for (let i = 0; i < 512; i += 6) box(0, i, 512, 2, "#fff1");
          for (const x of [122, 378]) {
            box(x, 0, 14, 512, "#0005");
            if (look.pants === 2) {
              box(x - 44, 134, 100, 174, "#0004");
              box(x - 44, 134, 100, 34, "#0005");
            }
            if (!look.pants) box(x, 0, 5, 512, "#ddd");
          }
        } else {
          box(0, 431, 512, 81, "#141620");
          box(0, 421, 512, 10, "#fff");
          for (let y = 84; y < 375; y += 50)
            for (const x of [0, 464])
              box(x, y, 48, 12, look.shoes ? "#0009" : "#eee");
          box(201, 0, 110, 410, "#0003");
        }
      } else if (look.top === 1) {
        box(0, 0, 512, 512, "#e4ecf4");
        for (let x = 0; x < 512; x += 256) {
          path([x, 0, x + 70, 0, x + 148, 512, x, 512], "#19283a");
          path([x + 79, 0, x + 94, 0, x + 172, 512, x + 157, 512], "#158ada");
        }
        if (type === "chest") words("ALPINE", 245, 215, 46, "#fd6131");
      }
    }
    if (type !== "helmet") {
      for (let i = 0; i < 2000; i++) {
        let y = hash(i) * 512;
        box(hash(i + 56) * 512, y, 2, 2, "#0005");
      }
      for (let x = 21; x < 512; x += 118)
        for (let y = 0; y < 512; y += 9) box(x, y, 1.5, 5, "#f1eee945");
    }
    const tex = new T.CanvasTexture(cv);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    const material = new T.MeshStandardMaterial({
      map: tex,
      bumpMap: type !== "helmet" && num === 70 ? leathers() : null,
      bumpScale: 0.0018,
      metalness: type === "helmet" ? 0.25 : 0.06,
      roughness:
        type === "helmet"
          ? 0.19
          : look && part === "top" && look.top >= 2
            ? 0.88
            : 0.53,
    });
    if (look) {
      material.userData.tint = colors[part][look[part]];
      fabrics.set(key, material);
    }
    return material;
  }
  return {
    chest: cloth("chest"),
    helmet: cloth("helmet"),
    arm: cloth("sleeve"),
    leg: cloth("leg"),
    boot: cloth("boot"),
    trim: look
      ? trims[look.top]
      : new T.MeshStandardMaterial({
          color,
          metalness: 0.36,
          roughness: 0.26,
        }),
  };
}
function piece(
  g: T.Object3D,
  geo: T.BufferGeometry,
  m: T.Material,
  x = 0,
  y = 0,
  z = 0,
) {
  const mesh = new T.Mesh(geo, m);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  g.add(mesh);
  return mesh;
}
function pad(
  g: T.Object3D,
  m: T.Material,
  x: number,
  y: number,
  z: number,
  a: number,
  b: number,
  d: number,
) {
  const o = piece(g, ball, m, x, y, z);
  o.scale.set(a, b, d);
  return o;
}
const yAxis = new T.Vector3(0, 1, 0);
const dir = new T.Vector3(),
  tmp = new T.Vector3();
// A tapered ash barrel, taped handle and capped knob. All riders share these buffers.
const ash = new T.MeshStandardMaterial({ color: 0xeaad60, roughness: 0.38 });
const tape = new T.MeshStandardMaterial({ color: 0x251c1a, roughness: 0.7 });
const stripe = new T.MeshStandardMaterial({ color: 0xd52b16 });
const barrel = shell(
  [
    [-0.126, 0.001, 0.001],
    [-0.125, 0.027, 0.027],
    [-0.104, 0.027, 0.027],
    [-0.094, 0.016, 0.016],
    [0.18, 0.017, 0.017],
    [0.52, 0.041, 0.041],
    [0.758, 0.043, 0.043],
    [0.78, 0.036, 0.036],
    [0.781, 0.001, 0.001],
  ],
  16,
);
const grip = new T.CylinderGeometry(0.018, 0.018, 0.245, 12);
const ring = new T.CylinderGeometry(0.044, 0.044, 0.032, 16);
export class Suit {
  bat = new T.Group();
  root = new T.Group();
  torso = new T.Group();
  head = new T.Group();
  sides: T.Mesh[][] = [];
  private joints = Array.from({ length: 6 }, () => [0, 0, 0]);
  constructor(
    public color: number,
    public num: number,
    private low = false,
    public look?: Look,
  ) {
    const id = color + "-" + num;
    if (!look && !kits.has(id)) kits.set(id, kit(color, num));
    const gear = look
      ? kit(new T.Color(colors.top[look.top]).getHex(), 70, look)
      : kits.get(id)!;
    this.root.add(this.torso, this.bat);
    piece(this.bat, barrel, ash);
    piece(this.bat, grip, tape, 0, 0.025);
    piece(this.bat, ring, stripe, 0, 0.658);
    piece(this.bat, ring, tape, 0, 0.708);
    this.torso.add(this.head);
    piece(this.torso, look?.character ? fitted : jacket, gear.chest);
    pad(this.torso, seam, 0, 0.462, 0, 0.093, 0.104, 0.092);
    pad(this.root, carbon, -0.291, 0, 0, 0.153, 0.117, 0.176);
    piece(this.head, helmet, gear.helmet);
    piece(this.head, visor, look ? lenses[look.accessory] : shield);
    if (!low) {
      piece(this.head, gasket, seam);
      piece(this.head, crown, badge);
      for (const side of [-1, 1]) {
        pad(
          this.head,
          seam,
          0.097,
          0.115,
          0.068 * side,
          0.039,
          0.011,
          0.013,
        ).rotation.z = -0.57;
        pad(
          this.head,
          seam,
          -0.137,
          0.075,
          0.052 * side,
          0.03,
          0.016,
          0.024,
        ).rotation.z = 0.48;
        pad(
          this.head,
          carbon,
          0.175,
          -0.087,
          0.082 * side,
          0.016,
          0.012,
          0.031,
        ).rotation.y = side * 0.65;
      }
    }
    pad(this.head, seam, 0.194, -0.091, 0, 0.012, 0.023, 0.065);
    pad(this.head, carbon, -0.158, 0.042, 0, 0.029, 0.016, 0.124);
    if (!low)
      for (let j = 0; j < 4; j++)
        pad(
          this.head,
          badge,
          0.205,
          -0.109 + j * 0.009,
          0,
          0.002,
          0.0015,
          0.045,
        );
    for (let side of [-1, 1]) {
      pad(this.head, carbon, 0.026, 0.004, side * 0.155, 0.032, 0.034, 0.009);
      pad(
        this.torso,
        num === 70 ? seam : gear.trim,
        -0.004,
        0.381,
        side * 0.192,
        0.107,
        0.092,
        0.091,
      );
      if (!low) {
        pad(this.head, badge, 0.025, 0.005, side * 0.163, 0.012, 0.012, 0.005);
        pad(
          this.torso,
          badge,
          -0.005,
          0.397,
          side * (look?.character ? 0.22 : 0.235),
          0.093,
          0.073,
          0.042,
        );
        pad(
          this.torso,
          carbon,
          -0.012,
          0.401,
          side * (look?.character ? 0.237 : 0.252),
          0.082,
          0.062,
          0.032,
        );
      }
      const set = [
        piece(this.root, arm, gear.arm),
        piece(this.root, arm, look && look.top >= 4 ? carbon : gear.arm),
        piece(this.root, leg, gear.leg),
        piece(this.root, arm, look?.shoes ? gear.leg : gear.boot),
        pad(this.root, seam, 0, 0, 0, 0.076, 0.062, 0.062),
        piece(this.root, boot, gear.boot),
        pad(this.root, gear.leg, 0, 0, 0, 0.091, 0.088, 0.084),
        pad(this.root, carbon, 0, 0, 0, 0.08, 0.079, 0.078),
      ];
      if (!low) {
        set.push(
          pad(this.root, badge, 0, 0, 0, 0.068, 0.055, 0.026),
          pad(this.root, gear.trim, 0, 0, 0, 0.072, 0.049, 0.025),
        );
        for (let k = 0; k < 4; k++)
          set.push(pad(this.root, carbon, 0, 0, 0, 0.038, 0.031, 0.013));
        set.push(pad(this.root, carbon, 0, 0, 0, 0.078, 0.068, 0.034));
        pad(set[5], carbon, 0.102, -0.019, side * 0.042, 0.059, 0.028, 0.018);
        pad(set[5], badge, 0.126, -0.026, side * 0.053, 0.026, 0.009, 0.008);
        const glove = new T.Group();
        glove.scale.setScalar(1).divide(set[4].scale);
        set[4].add(glove);
        pad(glove, gear.trim, 0.007, 0.04, 0, 0.057, 0.024, 0.058);
        for (let finger = 0; finger < 4; finger++)
          pad(
            glove,
            carbon,
            0.033,
            0.046,
            0.025 * (finger - 1.5),
            0.024,
            0.016,
            0.012,
          );
      }
      this.sides.push(set);
    }
    if (low) this.root.traverse((o) => (o.castShadow = false));
  }
  pose(
    seat: number,
    bar: number,
    lean: number,
    lift: number,
    tilt: number,
    attack: number,
    amount: number,
    batSide: number,
    phase: number,
    fall: number,
    win: boolean | number,
    first: boolean,
  ) {
    const load = commitment(lean),
      inside = Math.sign(lean) * load;
    const h = seat + 0.095 - load * 0.026,
      shift = lean * 0.032 + inside * 0.101;
    this.root.position.set(0, h, shift + fall * 0.53);
    this.root.children.forEach((o) => (o.visible = !first));
    this.torso.position.set(-0.288, 0, 0);
    this.torso.rotation.set(
      lean * 0.12 + inside * 0.089,
      -inside * 0.094,
      -tilt,
      "XZY",
    );
    this.head.position.set(0.036, 0.625, inside * 0.039);
    this.head.rotation.set(-lean * 0.89, -inside * 0.21, tilt - 0.087, "ZYX");
    this.torso.updateMatrix();
    const fit = this.look?.character ? 0.91 : 1;
    const [shoulder, hand, elbow, knee, foot, hip] = this.joints;
    function joint(v: number[], x: number, y: number, z: number) {
      v[0] = x;
      v[1] = y;
      v[2] = z;
    }
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1,
        m = this.sides[i],
        p = attack === s ? amount : 0,
        k = attack === s * 2 ? amount : 0;
      tmp
        .set(0, 0.377, 0.202 * s * fit)
        .applyMatrix4(this.torso.matrix)
        .toArray(shoulder);
      joint(
        hand,
        0.335 - p * 0.36,
        bar - h + p * 0.36,
        s * (0.307 + p * 0.54) - shift,
      );
      if (s === batSide) {
        this.bat.visible = !win && !fall;
        this.bat.position.fromArray(hand);
        const sweep = phase * Math.PI;
        dir
          .set(
            -0.85 + p * (1.2 - 1.32 * Math.cos(sweep)),
            0.39 - p * 0.38,
            s * (0.48 + p * 0.68),
          )
          .normalize();
        this.bat.quaternion.setFromUnitVectors(yAxis, dir);
      }
      if (win && i) {
        const amount = Number(win);
        hand[0] += (0.03 - hand[0]) * amount;
        hand[1] += (1.93 - h - hand[1]) * amount;
        hand[2] += (0.38 - hand[2]) * amount;
      }
      const { open, height, width, offset } = kneePose(lean, s, lift);
      const outside = load - open;
      joint(
        elbow,
        (shoulder[0] + hand[0]) * 0.5 - 0.163 + outside * 0.092,
        (shoulder[1] + hand[1]) * 0.5 - 0.084 - open * 0.093 + outside * 0.054,
        s * (0.318 + p * 0.23 + open * 0.03 - outside * 0.041) - shift * 0.39,
      );
      joint(
        knee,
        0.041 - open * 0.106 - outside * 0.041,
        height - h + k * 0.33 + outside * 0.045,
        s * (width + k * 0.235) - shift,
      );
      joint(
        foot,
        -0.231 + k * 0.26,
        0.378 - h + k * (0.258 + open * 0.37),
        s * (0.214 + k * 0.638 - open * 0.009) - shift,
      );
      function segment(j: number, a: number[], b: number[], rad: number) {
        dir.fromArray(a).sub(tmp.fromArray(b));
        const length = dir.length();
        m[j].position.copy(tmp).addScaledVector(dir, 0.5);
        m[j].scale.set(rad * fit, length * 1.13, rad * fit);
        m[j].quaternion.setFromUnitVectors(yAxis, dir.normalize());
      }
      segment(0, shoulder, elbow, 0.085);
      segment(1, elbow, hand, 0.073);
      joint(hip, -0.295, 0.021, s * 0.096);
      segment(2, hip, knee, 0.107);
      segment(3, knee, foot, 0.082);
      m[4].position.fromArray(hand);
      m[5].position.fromArray(foot);
      m[5].rotation.z = -0.13 + open * 0.17;
      m[6].position.fromArray(knee);
      m[7].position.fromArray(elbow);
      if (!this.low) {
        const sliderAngle = (Math.PI / 2 - Math.abs(lean)) * open;
        const distance = offset + 0.073 * (1 - open);
        m[8].position.fromArray(knee);
        m[8].position.y -= distance * Math.sin(sliderAngle);
        m[8].position.z += s * distance * Math.cos(sliderAngle);
        m[8].rotation.x = s * sliderAngle;
        m[14].position.copy(m[8].position);
        m[14].position.y += 0.019 * Math.sin(sliderAngle);
        m[14].position.z -= s * 0.019 * Math.cos(sliderAngle);
        m[14].rotation.x = s * sliderAngle;
        m[9].position.fromArray(elbow);
        m[9].position.z += s * 0.054;
        for (let j = 0; j < 4; j++)
          m[10 + j].position.set(
            hand[0] + 0.047,
            hand[1] - 0.017,
            hand[2] + 0.024 * (j - 1.5),
          );
      }
      if (first)
        for (let j of [1, 4, 7, 9, 10, 11, 12, 13])
          if (m[j]) m[j].visible = true;
    }
  }
}
