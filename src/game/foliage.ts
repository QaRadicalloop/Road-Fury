import * as T from "three";
import { hash } from "./route";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
// Branch clusters are drawn once and alpha tested on intersecting planes around the trunk.
let atlas: T.CanvasTexture[] = [];
export function canopy(pine: boolean) {
  const id = +pine;
  if (atlas[id]) return atlas[id];
  const cv = document.createElement("canvas");
  cv.width = cv.height = 512;
  const c = cv.getContext("2d")!;
  let seed = 844;
  const random = () => hash(seed++);
  function leaves(x: number, y: number, r: number, lit: number) {
    for (let j = 0; j < 144; j++) {
      let a = random() * 6.284,
        d = Math.sqrt(random()) * r,
        dx = Math.cos(a) * d,
        dy = Math.sin(a) * d * 0.68;
      const tone = Math.floor(lit + random() * 15 - (dy / r) * 11);
      c.fillStyle = "hsl(" + (66 + random() * 25) + ", 39%, " + tone + "%)";
      c.beginPath();
      c.ellipse(
        x + dx,
        y + dy,
        1.4 + random() * 5,
        1.4 + random() * 2,
        a,
        0,
        6.3,
      );
      c.fill();
    }
  }
  function branch(
    x: number,
    y: number,
    dir: number,
    len: number,
    thick: number,
    n: number,
  ) {
    let ex = x + Math.sin(dir) * len,
      ey = y - Math.cos(dir) * len;
    c.lineWidth = thick;
    c.strokeStyle = "#382b1d";
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(ex, ey);
    c.stroke();
    if (n) {
      for (let i = -1; i <= 1; i++)
        branch(
          ex,
          ey,
          dir * 0.82 + i * (0.56 + random() * 0.53),
          len * (0.58 + random() * 0.216),
          thick * 0.55,
          n - 1,
        );
    } else leaves(ex, ey, 22 + random() * 23, 44 - ey * 0.064);
  }
  if (pine) {
    c.fillStyle = "#473220";
    c.fillRect(250, 28, 12, 484);
    for (let j = 0; j < 78; j++) {
      const y = 422 - j * 5,
        side = j % 2 ? 1 : -1,
        w = y * 0.48 * (0.48 + random() * 0.55);
      for (let k = 0; k < 7; k++)
        leaves(
          256 + (side * w * k) / 7,
          y + k * 4,
          13 + y * 0.05,
          24 + random() * 10,
        );
    }
  } else {
    for (let j = 0; j < 4; j++) branch(256, 510, (j - 1.5) * 0.14, 141, 14, 4);
  }
  const t = (atlas[id] = new T.CanvasTexture(cv));
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
export const deciduous = cross(),
  fir = cross();
function cross() {
  return mergeGeometries(
    [0, 1, 2].map((i) => new T.PlaneGeometry().rotateY((i * Math.PI) / 3)),
  );
}
export function facade() {
  const cv = document.createElement("canvas");
  cv.width = 512;
  cv.height = 256;
  const c = cv.getContext("2d")!;
  c.fillStyle = "#e5d9c7";
  c.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 7; i++) {
    c.fillStyle = ["#e3a371", "#b46640", "#bca185", "#706a5b", "#c17a3a"][
      i % 5
    ];
    c.fillRect(i * 77, 0, 76, 256);
    const x = i * 77 + 6;
    c.fillStyle = "#3b302c";
    c.fillRect(x - 2, 55, 68, 133);
    c.fillStyle = "#1f2a36";
    c.fillRect(x, 61, 64, 121);
    for (let j = 0; j < 4; j++)
      for (let k = 0; k < 2; k++) {
        c.fillStyle = ["#34404a", "#443c34", "#bca373", "#5b564e", "#2c363b"][
          Math.floor(hash(i * 4 + j * 7 + k) * 5)
        ];
        c.fillRect(x + j * 16 + 1, 65 + k * 58, 14, 54);
      }
    c.fillStyle = "#77634d";
    c.fillRect(x - 3, 187, 72, 14);
    c.fillStyle = "#c1aa88";
    c.fillRect(x - 4, 182, 73, 8);
  }
  for (let i = 0; i < 19000; i++) {
    c.fillStyle = hash(i) < 0.5 ? "#cfb08220" : "#15131228";
    c.fillRect(hash(i + 3) * 512, hash(i + 4) * 256, 1, hash(i + 8) * 5);
  }
  let t = new T.CanvasTexture(cv);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}
