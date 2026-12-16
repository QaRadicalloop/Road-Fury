import * as T from "three";
import { hash, road, xyz } from "./route";

// A shared atlas keeps each downtown block to one draw call.
let atlas: T.CanvasTexture;
export function windows() {
  if (atlas) return atlas;
  const cv = document.createElement("canvas");
  cv.width = 512;
  cv.height = 1024;
  const c = cv.getContext("2d")!;
  const g = c.createLinearGradient(0, 0, 512, 900);
  g.addColorStop(0, "#494462");
  g.addColorStop(0.5, "#191f36");
  g.addColorStop(1, "#0a1022");
  c.fillStyle = g;
  c.fillRect(0, 0, 512, 1024);
  for (let row = 0; row < 42; row++)
    for (let j = 0; j < 18; j++) {
      let seed = row * 23 + j;
      c.fillStyle =
        hash(seed) > 0.66
          ? ["#ffe8b3", "#e29a77", "#ffbd8c", "#90ccff"][
              Math.floor(hash(seed + 238) * 4)
            ]
          : "#949df226";
      c.fillRect(8 + 28 * j, 13 + 24 * row, 19, 11);
    }
  c.fillStyle = "#ffc29d";
  c.fillRect(0, 0, 512, 4);
  for (const x of [0, 164, 330, 508]) {
    c.fillStyle = "#161e30";
    c.fillRect(x, 0, 4, 1024);
  }
  atlas = new T.CanvasTexture(cv);
  atlas.colorSpace = T.SRGBColorSpace;
  return atlas;
}
function towers(count: number) {
  return new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshBasicMaterial({ map: windows(), toneMapped: false }),
    count,
  );
}
export function downtown(group: T.Group, start: number) {
  const block = towers(16),
    m = new T.Object3D();
  for (let i = 0; i < 16; i++) {
    const s = start + (i % 4) * 30 + 14,
      side = i % 8 < 4 ? -1 : 1;
    const seed = s + i * 135;
    const h = 13 + hash(seed) * 49;
    m.position.copy(
      xyz(s, side * (i < 8 ? 43 : 82) + hash(seed + 2) * 9, h * 0.48 - 2),
    );
    m.rotation.y = road(s).angle + hash(seed + 43) * 0.45;
    m.scale.set(14 + hash(s) * 11, h + 5, 19 + hash(seed + 1) * 7);
    m.updateMatrix();
    block.setMatrixAt(i, m.matrix);
    block.setColorAt(i, new T.Color().setScalar(0.43 + hash(seed + 44) * 0.55));
  }
  group.add(block);
  const lights = new T.InstancedMesh(
    new T.BoxGeometry(0.09, 0.098, 2.7),
    new T.MeshBasicMaterial({ color: 0x5cffff, toneMapped: false }),
    40,
  );
  for (let i = 0; i < 40; i++) {
    let s = start + (i % 20) * 6;
    m.position.copy(xyz(s, i < 20 ? -7.98 : 7.98, 0.63));
    m.rotation.set(road(s).grade, road(s).angle, 0, "YXZ");
    m.scale.setScalar(1);
    m.updateMatrix();
    lights.setMatrixAt(i, m.matrix);
  }
  group.add(lights);
  // Illuminated bridge ribs in alternating colors.
  if (start === 240 || start === 960 || start === 1560) {
    const arch = new T.CatmullRomCurve3(
      [
        [-8.15, 0],
        [-7.8, 5],
        [-5, 7.8],
        [0, 9],
        [5, 7.8],
        [7.8, 5],
        [8.15, 0],
      ].map(([x, y]) => new T.Vector3(x, y, 0)),
    );
    const geo = new T.TubeGeometry(arch, 32, 0.125, 6, false);
    const ribs = new T.InstancedMesh(
      geo,
      new T.MeshBasicMaterial({ toneMapped: false }),
      14,
    );
    for (let i = 0; i < 14; i++) {
      const s = start + 9 + i * 7;
      m.position.copy(xyz(s));
      m.rotation.set(road(s).grade, road(s).angle, road(s).bank, "YXZ");
      m.updateMatrix();
      ribs.setMatrixAt(i, m.matrix);
      ribs.setColorAt(i, new T.Color(i % 3 ? 0x54eeff : 0xff951e));
    }
    group.add(ribs);
  }
}

export function skyline(group: T.Group) {
  const block = towers(102),
    m = new T.Object3D();
  for (let i = 0; i < 102; i++) {
    const layer = Math.floor(i / 34);
    const h = 0.58 + hash(i + 300) * 1.39 + layer * 0.29;
    m.position.set(
      ((i % 34) - 17) * (0.48 + layer * 0.11),
      h * 0.5 - 0.16,
      -5.5 - layer * 1.7,
    );
    m.scale.set(0.31 + hash(i + 55) * 0.38, h, 0.44);
    m.rotation.y = hash(i) * 0.45;
    m.updateMatrix();
    block.setMatrixAt(i, m.matrix);
    block.setColorAt(i, new T.Color().setScalar(0.35 + 0.19 * layer));
  }
  group.add(block);
}
