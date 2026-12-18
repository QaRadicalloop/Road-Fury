import * as T from "three";
import { pine as needles, asphalt, grass, release } from "./assets";
import { bridge, hash, inTunnel, road, width, xyz } from "./route";
import { gates, sections, sector } from "./config";
import { downtown } from "./city";
import { canopy, deciduous, fir, facade } from "./foliage";
const V = T.Vector3;
let wall: T.Texture | undefined;
let crowd: T.Texture | undefined;
function stands() {
  if (crowd) return crowd;
  const cv = document.createElement("canvas");
  cv.width = 1024;
  cv.height = 320;
  const c = cv.getContext("2d")!;
  let seed = 22;
  const rand = () => hash(++seed);
  for (let j = 0; j < 9; j++)
    for (let k = 0; k < 54; k++) {
      const x = k * 19 + rand() * 10,
        y = 11 + j * 34 + rand() * 19;
      if (rand() < 0.1) continue;
      c.fillStyle = ["#2b272a", "#c08c61", "#7e4d37", "#d99b69"][
        Math.floor(rand() * 4)
      ];
      c.beginPath();
      c.arc(x, y, 5.6, 0, 6.29);
      c.fill();
      c.fillStyle = [
        "#165884",
        "#b52311",
        "#ebb731",
        "#d7dbe5",
        "#202127",
        "#243b54",
        "#31766d",
      ][Math.floor(rand() * 7)];
      c.beginPath();
      c.roundRect(x - 8, y + 5, 16, 23, 4);
      c.fill();
      if (rand() > 0.57) c.fillRect(x - 6, y - 6, 14, 4);
      if (rand() > 0.92) c.fillRect(x - 9, y - 15, 4, 28);
    }
  const map = (crowd = new T.CanvasTexture(cv));
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
// A finite set of route signs is shared across chunks and replays.
const signMaps = new Map<string, T.Texture>();
function sign(text: string, bg: string) {
  const key = bg + text,
    cached = signMaps.get(key);
  if (cached) return new T.MeshBasicMaterial({ map: cached });
  const cv = document.createElement("canvas");
  cv.width = 768;
  cv.height = 144;
  const ctx = cv.getContext("2d")!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 768, 144);
  ctx.strokeStyle = "white";
  ctx.lineWidth = 5;
  ctx.strokeRect(7, 7, 754, 130);
  ctx.font = "italic 800 69px Barlow Condensed, sans-serif";
  ctx.fillStyle = "white";
  ctx.textAlign = "center";
  ctx.fillText(text, 384, 96, 710);
  const map = new T.CanvasTexture(cv);
  map.anisotropy = 4;
  signMaps.set(key, map);
  map.colorSpace = T.SRGBColorSpace;
  return new T.MeshBasicMaterial({ map, side: T.FrontSide });
}
const bend = (s: number) => Math.abs(road(s).bend);
function height(s: number, l: number) {
  const d = Math.max(0, Math.abs(l) - 10);
  if (bridge(s)) return -d * 0.68;
  if (inTunnel(s)) return d * 1.7;
  if (sector(s) === 2) {
    const slope = Math.tanh(Math.sin(s / 366) * 4) * Math.sign(l);
    return (
      Math.min(42, d) *
      (0.096 -
        0.54 * slope +
        0.13 * Math.sin(s * 0.027) +
        Math.sin(s * 0.069 + l * 0.28) * 0.05)
    );
  }
  return (
    Math.max(d - 14, 0) *
    (0.12 + 0.17 * Math.sin(0.018 * s) + 0.07 * Math.cos(l * 0.37 + s * 0.066))
  );
}
const cube = new T.BoxGeometry(),
  pole = new T.CylinderGeometry(0.5, 0.5, 1, 9),
  rock = new T.DodecahedronGeometry(0.55, 0),
  cone = new T.ConeGeometry(0.57, 1, 10);
export class Chunk {
  root = new T.Group();
  start = -1e4;
  pool = new Map<T.BufferGeometry, T.InstancedMesh>();
  surfaces = new T.Group();
  constructor() {
    this.root.add(this.surfaces);
    for (let [geo, n] of [
      [cube, 1750],
      [pole, 350],
      [rock, 800],
      [deciduous, 340],
      [fir, 340],
    ] as const) {
      const mat = new T.MeshStandardMaterial({ roughness: 0.81 });
      if (geo === fir || geo === deciduous) {
        mat.map = geo === fir ? needles : canopy(false);
        mat.alphaTest = 0.46;
        mat.side = T.DoubleSide;
        mat.alphaToCoverage = true;
        mat.onBeforeCompile = (s) => {
          s.uniforms.uTime = wind;
          s.vertexShader =
            "uniform float uTime;\n" +
            s.vertexShader.replace(
              "#include <begin_vertex>",
              "#include <begin_vertex>\n transformed.x+=0.024*sin(uTime*1.6+instanceMatrix[3].x+position.y)*(position.y+0.5);",
            );
        };
      }
      const mesh = new T.InstancedMesh(geo, mat, n);
      mesh.renderOrder = geo === fir || geo === deciduous ? 4 : 0;
      mesh.receiveShadow = true;
      mesh.castShadow = geo === cube || geo === pole;
      mesh.count = 0;
      this.pool.set(geo, mesh);
      this.root.add(mesh);
    }
  }
  // The busiest city block has 6 buildings per side with up to 3 floors.
  // Reuse both buffers across the entire race instead of creating and
  // retiring dozens of independent surfaces at each boundary.
  private fronts?: T.InstancedMesh;
  private sides?: T.InstancedMesh;
  private walls() {
    if (this.fronts) return;
    wall ??= facade();
    this.fronts = new T.InstancedMesh(
      new T.PlaneGeometry(7.96, 3.38),
      new T.MeshStandardMaterial({ map: wall, roughness: 0.64 }),
      36,
    );
    this.fronts.receiveShadow = true;
    this.sides = new T.InstancedMesh(
      new T.PlaneGeometry(11.94, 2.4),
      new T.MeshStandardMaterial({ map: wall }),
      12,
    );
    for (const mesh of [this.fronts, this.sides]) {
      mesh.count = 0;
      this.root.add(mesh);
      this.pool.set(mesh.geometry, mesh);
    }
  }
  *fill(start: number, quality: number, from: number, to: number) {
    this.start = start;
    // The boundary frame is already uploading the next visible section.
    // Start retiring the old GPU buffers on subsequent frames.
    yield;
    while (this.surfaces.children.length) {
      const old = this.surfaces.children.at(-1)!;
      this.surfaces.remove(old);
      release(old);
      yield;
    }
    this.pool.forEach((m) => (m.count = 0));
    const dummy = new T.Object3D(),
      color = new T.Color();
    const put = (
      s: number,
      l: number,
      y: number,
      w: number,
      h: number,
      d: number,
      c: number,
      geo: T.BufferGeometry = cube,
      r = 0,
    ) => {
      let m = this.pool.get(geo)!,
        i = m.count++;
      const b = road(s);
      dummy.position.set(
        b.c.x + l * Math.cos(b.angle),
        b.c.y + y + height(s, l) + l * b.bank,
        b.c.z - l * Math.sin(b.angle),
      );
      dummy.rotation.set(b.grade, b.angle + r, b.bank, "YXZ");
      dummy.scale.set(w, h, d);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      m.setColorAt(i, color.set(c));
    };
    const board = (
      s: number,
      l: number,
      y: number,
      w: number,
      h: number,
      text: string,
      c: string,
    ) => {
      const o = new T.Mesh(new T.PlaneGeometry(w, h), sign(text, c));
      o.position.copy(xyz(s, l, y));
      o.rotation.y = road(s).angle;
      this.surfaces.add(o);
    };
    function strip(
      group: T.Group,
      mat: T.Material,
      columns: number[],
      offset: (s: number, l: number) => number,
      mode = 0,
    ) {
      let positions: number[] = [],
        uv: number[] = [],
        indices: number[] = [],
        n = columns.length;
      for (let i = 0; i <= 60; i++) {
        let s = start + i * 2;
        for (let j = 0; j < n; j++) {
          let l = columns[j] + Math.sign(columns[j]) * (width(s) - 7);
          let p = xyz(s, l, offset(s, l));
          positions.push(p.x, p.y, p.z);
          uv.push(l / (mode ? 12 : 6), s / (mode ? 12 : 6));
          let k = i * n + j;
          if (j && i) indices.push(k - n - 1, k - n, k, k - n - 1, k, k - 1);
        }
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
      geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      const o = new T.Mesh(geo, mat);
      o.receiveShadow = true;
      o.renderOrder = mode ? 2 : 1;
      group.add(o);
    }
    if (start < 1920) downtown(this.surfaces, start);
    yield;
    strip(this.surfaces, asphalt(), [-8.45, 0, 8.45], () => 0);
    for (const side of [-1, 1]) {
      const terrain = [8.35, 9, 10, 12, 15, 19, 25, 34, 49, 70, 92]
        .map((l) => l * side)
        .sort((a, b) => a - b);
      strip(
        this.surfaces,
        new T.MeshStandardMaterial({
          map: grass,
          color: sector(start) === 2 ? 0x88876a : 0x99ab69,
          side: T.DoubleSide,
        }),
        terrain,
        (s, l) => height(s, l) - 0.055,
        1,
      );
      for (let s = start; s < start + 120; s += 4) {
        yield;
        const w = width(s),
          town = sector(s) === 0,
          tunnel = inTunnel(s);
        put(s + 2, side * w, 0.014, 0.125, 0.017, 4.06, 0xf2f2e8);
        put(s + 2, side * 0.104, 0.014, 0.086, 0.016, 4.06, 0xffc64c);
        if (s % 12 === 0)
          put(s + 2, side * w * 0.5, 0.016, 0.13, 0.018, 4, 0xfafafa);
        let rail = side * (w + 1.25);
        if (tunnel) {
          put(s + 2, rail + side * 0.25, 3, 0.8, 6, 4.18, 0x575355);
          put(s + 2, side * 4.64, 6.04, 9.46, 0.45, 4.17, 0x333339);
          put(s + 2, side * 6, 5.65, 0.32, 0.12, 2.6, 0xffe8a9);
          put(s + 2, rail - 0.26 * side, 0.68, 0.18, 0.18, 4.2, 0xffbc20);
          continue;
        }
        const trackside = s < 88 || s > 11760;
        if (trackside || (sector(s) === 2 && bend(s) > 0.003)) {
          for (let k = 0; k < 2; k++)
            put(
              s + 1 + 2 * k,
              side * (w + 0.52),
              0.034,
              0.8,
              0.052,
              2.055,
              k ? 0xf2efe8 : 0xce1b11,
            );
        }
        if (trackside) {
          // Safety fence with horizontal wires, pit bays and stepped stands.
          put(s, rail, 0.93, 0.088, 2.85, 0.092, 0x343b41, pole);
          for (let k = 0; k < 6; k++)
            put(s + 2, rail, 1.06 + k * 0.242, 0.02, 0.018, 4.1, 0x454c54);
          if (s % 12 === 0) {
            const o = new T.Mesh(
              new T.PlaneGeometry(11.86, 0.73),
              sign(
                s % 24 ? "ROAD FURY   /   3D" : "INDIAN   HIGHWAY",
                s % 24 ? "#1b2633" : "#cf3012",
              ),
            );
            o.position.copy(xyz(s + 6, rail - side * 0.32, 0.43));
            o.rotation.set(
              0,
              road(s + 6).angle - (side * Math.PI) / 2,
              0,
              "YXZ",
            );
            this.surfaces.add(o);
          }
          if (side === 1 && s % 12 === 0) {
            const pit = s + 6;
            put(pit, 17, 3.31, 11, 6.6, 12.04, 0xd4d3cd);
            put(pit, 11.3, 4.83, 0.46, 2.28, 11.9, 0x21374b);
            for (let n = 0; n < 6; n++) {
              put(pit - 5 + n * 2, 11, 4.8, 0.15, 2.57, 0.08, 0xd7e0ec);
              put(pit - 5 + n * 2, 11.07, 5.17, 0.07, 0.039, 1.94, 0x58788b);
            }
            put(pit, 11.27, 6.26, 0.92, 0.33, 12.08, 0xd71e12);
            put(pit, 11.5, 6.75, 3.64, 0.17, 12.07, 0xece8df);
            put(pit, 11.23, 3.5, 1.12, 0.32, 12.07, 0xe9ebe8);
            put(pit, 11.12, 3.08, 0.95, 0.51, 12.01, 0xc62711);
            for (let bay of [-4, 0, 4]) {
              put(pit + bay, 11.47, 1.39, 0.17, 2.79, 3.63, 0x202731);
              for (let k = 0; k < 4; k++)
                put(
                  pit + bay,
                  11.32,
                  2.18 + k * 0.154,
                  0.08,
                  0.124,
                  3.64,
                  0x494f54,
                );
            }
          }
          if (side === -1) {
            if (s % 12 === 0) {
              const audience = new T.Mesh(
                new T.PlaneGeometry(12.07, 8.3),
                new T.MeshStandardMaterial({
                  map: stands(),
                  alphaTest: 0.31,
                  side: T.DoubleSide,
                  roughness: 0.96,
                }),
              );
              audience.rotation.set(
                -1.135,
                road(s + 6).angle + Math.PI / 2,
                0,
                "YXZ",
              );
              audience.position.copy(xyz(s + 6, -15.29, 3.49));
              this.surfaces.add(audience);
            }
            for (let j = 0; j < 8; j++) {
              put(
                s + 2,
                -12 - j * 0.95,
                0.75 + j * 0.41,
                1.07,
                0.51,
                4.05,
                0x777878,
              );
              put(
                s + 2,
                -11.85 - j * 0.95,
                1.16 + j * 0.41,
                0.71,
                0.37,
                4.08,
                j % 3 === 0 ? 0xc7cbd1 : 0x384258,
              );
            }
            put(s, -19.5, 4.16, 0.19, 8.32, 0.22, 0x35383d);
            put(s + 2, -15.9, 8.36, 10.7, 0.19, 4.09, 0xdce3e6);
            put(s + 2, -10.6, 8.29, 0.21, 0.33, 4.09, 0xbf2915);
          }
          if (s >= -4 && s < 22 && s % 8 === 0) {
            for (let lane of [1.62, 4.84]) {
              put(s, side * lane, 0.019, 1.58, 0.02, 0.084, 0xe7e6db);
              for (let sign of [-1, 1])
                put(
                  s - 0.31,
                  side * lane + sign * 0.77,
                  0.019,
                  0.064,
                  0.02,
                  0.61,
                  0xf8f7ed,
                );
            }
          }
        }
        if (town || bridge(s) || trackside) {
          put(
            s + 2,
            rail,
            0.36,
            0.48,
            0.73,
            4.1,
            trackside ? 0x384351 : s % 8 === 0 ? 0xe4e3dc : 0x272729,
          );
          put(s + 2, rail, 0.76, 0.46, 0.065, 4.1, 0xad947d);
        } else {
          put(s, rail, 0.38, 0.11, 0.8, 0.12, 0x515150);
          put(s + 2, rail, 0.6, 0.12, 0.27, 4.12, 0xa3a2a1);
          put(s, rail - 0.083 * side, 0.73, 0.052, 0.185, 0.1, 0xff9d12);
        }
        if (
          !trackside &&
          s % 32 === 0 &&
          (town || s > 9000 || sector(s) === 1)
        ) {
          put(s, rail, 0.0 + 4, 0.152, 8, 0.152, 0x494342, pole);
          put(s, rail - side * 1.1, 7.92, 2.34, 0.11, 0.12, 0x373639);
          if (sector(s) !== 1)
            put(s, rail - side * 2.21, 7.87, 0.93, 0.14, 0.54, 0xffe5aa);
        }
        if (bridge(s)) continue;
        if (sector(s) === 1 && s % 12 === 0) {
          for (let j = 0; j < 6; j++)
            put(
              s + 6,
              side * (27 + j * 2.7),
              0.21,
              1.9,
              0.68,
              12.1,
              j % 2 ? 0x8a9638 : 0x848741,
            );
        }
        if (sector(s) === 1 && s % 32 === 0) {
          for (let j = 0; j < 2; j++)
            put(
              s + 16,
              rail - side * (0.3 + j * 1.45),
              7.77,
              0.04,
              0.04,
              32.4,
              0x2a2521,
            );
        }
        if (town && s > 270 && s % 120 === 60) {
          put(s, side * 13, 5.41, 0.17, 10.8, 0.17, 0x464442, pole);
          board(
            s,
            side * 13,
            10,
            7.4,
            2.4,
            hash(s) > 0.5 ? "GO   VELOCE" : "FURY    /    RACING",
            "#b82b0a",
          );
        }
        const r = hash(s + side);
        if (
          ((town && s > 230 && s % 20 === 0) ||
            (sector(s) === 1 && s % 120 === 0)) &&
          s >= 0
        ) {
          const l = side * 16,
            stories = town ? 1 + Math.floor(r * 3) : 1,
            h = stories * 3.4,
            station = s % 100 === 0;
          this.walls();
          const orientation = road(s);
          dummy.scale.setScalar(1);
          dummy.rotation.set(
            orientation.grade,
            orientation.angle,
            orientation.bank,
            "YXZ",
          );
          for (let floor = 0; floor < stories; floor++) {
            dummy.position.copy(xyz(s - 6.39, l, 1.7 + floor * 3.4));
            dummy.updateMatrix();
            this.fronts!.setMatrixAt(this.fronts!.count++, dummy.matrix);
          }
          if (town && s % 40 === 0) {
            put(s, l, h + 1, 2.4, 2, 2.4, 0x2a3033, pole);
            put(s + 3, l - 2, h + 1.1, 0.07, 2.2, 0.07, 0x333435, pole);
          }
          const stucco = [0xc67955, 0xe1b973, 0x91aaad, 0xdac7b4][
            Math.floor(4 * r)
          ];
          put(s, l, h / 2, 8, h, 12, stucco);
          if (town) {
            dummy.scale.setScalar(1);
            dummy.position.copy(xyz(s, side * 11.72, 1.49));
            dummy.rotation.set(0, orientation.angle - (side * Math.PI) / 2, 0);
            dummy.updateMatrix();
            this.sides!.setMatrixAt(this.sides!.count++, dummy.matrix);
          }
          put(s, l, h, 8.4, 0.34, 12.5, 0x9e5935);
          for (let j = 0; j < stories; j++)
            for (let k = -1; k <= 1; k++) {
              put(
                s + k * 3.5,
                side * 11.96,
                j * 3.4 + 1.52,
                0.18,
                j === 0 ? 2.84 : 1.67,
                2.47,
                0x25333e,
              );
              put(
                s + k * 3.5,
                side * 11.8,
                j * 3.4 + 2.42,
                0.41,
                0.12,
                2.77,
                0xe2d7cb,
              );
            }
          put(
            s,
            side * 11.19,
            2.86,
            2.4,
            0.27,
            12.24,
            station ? 0xff5422 : 0x284850,
          );
          const shop = [
            "CHAI POINT",
            "KUMAR MOTORS",
            "PUNJAB DHABA",
            "HILL MARKET",
          ];
          board(
            s - 6.6,
            l,
            2.75,
            7.63,
            1.44,
            station ? "FUEL  24/7" : shop[Math.floor(r * 4)],
            station ? "#bd3209" : "#066760",
          );
          if (station)
            for (let k of [-3, 3])
              put(s + k, side * 10.69, 0.91, 0.74, 1.82, 0.88, 0xe85927);
          else {
            put(s + 3, side * 10.47, 0.63, 1.69, 0.9, 3.73, 0x99372a);
            put(s + 3, side * 10.47, 1.23, 1.46, 0.59, 2.08, 0x253543);
          }
        }
        if (s > 260 && s % 120 === 40) {
          put(s, side * 10, 2.44, 0.18, 4.88, 0.18, 0x515053, pole);
          board(
            s,
            side * 10,
            4.36,
            4.55,
            1.05,
            sector(s) === 2
              ? "↑  MOUNTAIN PASS"
              : "↑  NH 44     " +
                  Math.max(0, Math.ceil((12000 - s) / 1000)) +
                  " KM",
            "#00634b",
          );
        }
        if (sector(s) === 2 && bend(s) > 0.006 && s % 12 === 0) {
          board(
            s,
            rail,
            1.51,
            1.22,
            0.96,
            road(s).bend > 0 ? "❮" : "❯",
            "#d98707",
          );
          put(s, rail, 1, 0.09, 1.76, 0.09, 0x3b352e);
        }
        for (let j = 0; j < quality + 2; j++) {
          let f = hash(s + j * 33 + side * 11),
            l = side * ((town || trackside ? 24 : 10) + f * 38),
            loc = s + j * 0.61;
          if (
            (trackside && j > 0) ||
            (town && j > 1) ||
            (sector(s) === 1 && r < 0.52)
          )
            continue;
          let size = 3 + hash(s + j + side * 87) * 9;
          if (sector(s) === 2 && height(loc, l) < -2 && j > 0) continue;
          put(
            loc,
            l,
            size * 0.28,
            0.022 * size,
            0.59 * size,
            0.022 * size,
            0x4a3625,
            pole,
          );
          let pine = sector(s) === 2;
          put(
            loc,
            l,
            size * 0.5,
            size * (pine ? 0.52 : 0.88),
            size,
            size * (pine ? 0.52 : 0.88),
            0xffffff,
            pine ? fir : deciduous,
            f * 4,
          );
        }
        if (!town && !trackside && s % 8 === 0)
          put(
            s,
            side * (10 + r * 3),
            0.27,
            1 + r * 2,
            1 + r,
            2 + r * 2,
            0x81745e,
            rock,
            r,
          );
        if (s > 11880 && s < 12080)
          for (let j = 0; j < 4; j++) {
            put(
              s + j,
              side * 10,
              0.87,
              0.48,
              1.42,
              0.41,
              [0xf74218, 0x1862ab, 0xffefcd, 0xefbb17][j],
              pole,
            );
            put(s + j, side * 10, 1.76, 0.36, 0.39, 0.38, 0xae754f, rock);
          }
      }
    }
    for (let g of [from + 26, ...gates.filter((g) => g > from && g <= to)])
      if (g >= start && g < start + 120) {
        let w = width(g) + 1.4;
        for (let l of [-w, w]) put(g, l, 3.27, 0.42, 6.55, 0.42, 0x25272a);
        board(
          g,
          0,
          6,
          w * 2 + 0.4,
          1.7,
          g === from + 26
            ? "ROAD FURY    /    START"
            : g === to
              ? "FINISH   /   ROAD FURY"
              : "CHECKPOINT    /    " + sections[sector(g)].toUpperCase(),
          "#ce390a",
        );
        for (let i = -16; i < 16; i++)
          for (let j = 0; j < 2; j++)
            put(
              g + j * 0.43,
              i * 0.43,
              0.023,
              0.43,
              0.02,
              0.43,
              (i + j) % 2 ? 0x111111 : 0xffffff,
            );
      }
    this.pool.forEach((o) => {
      o.visible = o.count > 0;
      if (!o.visible) return;
      o.instanceMatrix.clearUpdateRanges();
      o.instanceMatrix.addUpdateRange(0, o.count * 16);
      o.instanceMatrix.needsUpdate = true;
      if (o.instanceColor) {
        o.instanceColor.clearUpdateRanges();
        o.instanceColor.addUpdateRange(0, o.count * 3);
        o.instanceColor.needsUpdate = true;
      }
      o.computeBoundingSphere();
    });
    this.root.updateMatrixWorld(true);
  }
  dispose() {
    release(this.root);
  }
}
export const wind = { value: 0 };
// All scenery is authored in world space. Only the streaming job changes
// its transforms. Wind uses a shader uniform and needs no matrix traversal.
class Scenery extends T.Group {
  override updateMatrixWorld() {}
}
export class World {
  chunks: Chunk[] = [];
  root = new Scenery();
  constructor(
    public quality: number,
    public from = 0,
    public to = 12000,
  ) {
    for (let i = 0; i < 6; i++) {
      let c = new Chunk();
      this.chunks.push(c);
      this.root.add(c.root);
    }
  }
  // Five visible slots plus a staging slot. Only the slot that has left
  // the active range can be reused. A jump or reset fills missing slots immediately.
  jobs = new Map<Chunk, Generator<void>>();
  frame(s: number, t: number, budget = false, stagingMs = 0.9) {
    wind.value = t;
    const i = Math.floor(s / 120);
    for (let j = i - 1; j <= i + 4; j++) {
      const chunk = this.chunks[(j + 6) % 6],
        start = j * 120;
      const active = j <= i + 3;
      chunk.root.visible = active && (!budget || j <= i + 2);
      let job = this.jobs.get(chunk);
      const changed = chunk.start !== start;
      if (changed) {
        job = chunk.fill(start, this.quality, this.from, this.to);
        this.jobs.set(chunk, job);
      }
      if (!job) continue;
      if (!active && changed) {
        job.next();
        continue;
      }
      // Only the extra, not-yet-visible slot may yield to a busy frame.
      const deadline = performance.now() + stagingMs;
      do {
        if (job.next().done) {
          this.jobs.delete(chunk);
          break;
        }
      } while (active || performance.now() < deadline);
    }
  }
  dispose() {
    this.chunks.forEach((c) => c.dispose());
  }
}
