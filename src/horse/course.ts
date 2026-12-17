import * as T from "three";
import { track } from "./race";
export function course(scene: T.Scene) {
  const loader = new T.TextureLoader();
  const texture = (url: string) => {
    const m = loader.load("./assets/" + url);
    m.colorSpace = T.SRGBColorSpace;
    m.anisotropy = 4;
    return m;
  };
  const sky = texture("day.png");
  scene.background = sky;
  scene.fog = new T.FogExp2(0xe1e6d7, 0.0048);
  const grass = texture("grass.jpg");
  grass.wrapS = grass.wrapT = T.RepeatWrapping;
  grass.repeat.set(90, 90);
  const turf = new T.Mesh(
    new T.PlaneGeometry(930, 930),
    new T.MeshStandardMaterial({ map: grass, color: 0xb7db81 }),
  );
  turf.position.set(64, -0.04, 100);
  turf.rotation.x = -Math.PI / 2;
  turf.receiveShadow = true;
  scene.add(turf);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#b2835c";
  ctx.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 140000; i++) {
    ctx.fillStyle = i % 2 ? "#42241740" : "#ffe4af40";
    ctx.fillRect(
      Math.random() * 1024,
      Math.random() * 1024,
      Math.random() * 4,
      Math.random() * 6,
    );
  }
  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = "#451f1622";
    ctx.fillRect(Math.random() * 1024, Math.random() * 1024, 7, 11);
  }
  const dirt = new T.CanvasTexture(canvas);
  dirt.wrapT = T.RepeatWrapping;
  dirt.colorSpace = T.SRGBColorSpace;
  dirt.anisotropy = 8;
  const pos: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  for (let s = 0; s <= 800; s++) {
    for (const l of [-7.4, 7.4]) {
      let p = track(s, l);
      pos.push(p.x, 0, p.z);
      uv.push(l < 0 ? 0 : 1, s / 16);
    }
    let k = s * 2;
    if (s) indices.push(k - 2, k, k - 1, k - 1, k, k + 1);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const trackMesh = new T.Mesh(
    geo,
    new T.MeshStandardMaterial({ map: dirt, bumpMap: dirt, bumpScale: 0.02 }),
  );
  trackMesh.receiveShadow = true;
  scene.add(trackMesh);
  const batches = new Map<string, T.Matrix4[]>(),
    temp = new T.Object3D();
  function box(
    color: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    t = 0,
  ) {
    temp.position.set(x, y, z);
    temp.scale.set(w, h, d);
    temp.rotation.set(0, t, 0);
    temp.updateMatrix();
    if ((w === 0.36 && d === 0.46) || (w === 0.22 && d === 0.23))
      color += ":crowd";
    if (!batches.has(color)) batches.set(color, []);
    batches.get(color)!.push(temp.matrix.clone());
  }
  const white = "#fffae9",
    green = "#104939",
    gold = "#ffc357";
  for (const side of [-1, 1]) {
    for (let i = 0; i < 800; i += 4) {
      let a = track(i, side * 6.9),
        b = track(i + 4, side * 6.9);
      box(white, a.x, 0.59, a.z, 0.11, 1.18, 0.11);
      for (const y of [0.62, 1.16])
        box(
          white,
          (a.x + b.x) / 2,
          y,
          (a.z + b.z) / 2,
          0.12,
          0.105,
          Math.hypot(a.x - b.x, a.z - b.z) + 0.025,
          track(i + 2).t,
        );
      if (i % 100 === 0) {
        box(i ? green : "#c63127", a.x, 1.8, a.z, 0.17, 3.6, 0.17);
        box(gold, a.x, 3.35, a.z, 0.12, 0.5, 1.24, a.t);
      }
    }
  }
  for (let j = 0; j < 32; j++)
    for (let k = 0; k < 2; k++)
      box(
        (k + j) % 2 ? white : "#272424",
        -6.6 + j * 0.425,
        0.005,
        k * 0.2,
        0.428,
        0.01,
        0.201,
      );
  // Grandstand, spectators, infield hedges and advertising
  for (let j = 0; j < 9; j++) {
    const z = 7 + 20 * j;
    box(green, -19, 8.6, z, 15, 0.28, 19.95);
    box(white, -12, 8.25, z, 0.25, 0.58, 20);
    box(white, -25, 4, z, 0.36, 8.9, 19);
    box(white, -13, 4, z - 9.8, 0.22, 8.9, 0.22);
    for (let i = 0; i < 10; i++) {
      const x = -13 - i * 1.1,
        y = i * 0.51 + 1;
      box("#697375", x, y / 2, z, 1.16, y, 20);
      for (let n = 0; n < 24; n++)
        if (Math.random() > 0.23) {
          const zz = z - 9.55 + n * 0.82;
          box(
            [white, green, gold, "#37425c", "#b74739"][
              Math.floor(Math.random() * 5)
            ],
            x,
            y + 0.41,
            zz,
            0.36,
            0.73,
            0.46,
          );
          box("#986647", x, y + 0.92, zz, 0.22, 0.25, 0.23);
        }
    }
  }
  for (let i = 0; i < 800; i += 8) {
    let a = track(i, 11);
    box("#477331", a.x, 0.52, a.z, 2.2, 1.1, 8.1, a.t);
    if (i % 40 < 24) {
      let p = track(i, -8);
      box(i % 24 ? green : gold, p.x, 0.63, p.z, 0.18, 1.25, 8, p.t);
    }
  }
  for (const [color, mat] of batches) {
    const mesh = new T.InstancedMesh(
      color.endsWith(":crowd")
        ? new T.SphereGeometry(0.64, 6, 5)
        : new T.BoxGeometry(),
      new T.MeshStandardMaterial({ color: color.split(":")[0] }),
      mat.length,
    );
    mat.forEach((m, i) => mesh.setMatrixAt(i, m));
    scene.add(mesh);
  }
  const pine = texture("pine.png");
  const trees = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({ map: pine, alphaTest: 0.43, side: T.DoubleSide }),
    760,
  );
  for (let i = 0; i < 380; i++) {
    const p = track(
      i * 2.11,
      i % 5 ? -38 - Math.random() * 42 : 25 + Math.random() * 20,
    );
    let h = 9 + Math.random() * 21;
    temp.position.set(p.x, h * 0.46, p.z);
    temp.scale.set(h * 0.85, h, 1);
    for (const j of [0, 1]) {
      temp.rotation.y = p.t + 1 + j * 1.57;
      temp.updateMatrix();
      trees.setMatrixAt(2 * i + j, temp.matrix);
    }
  }
  scene.add(trees);
  for (const d of [0, 200, 400, 600]) {
    const a = track(d, -9.4),
      label = document.createElement("canvas");
    label.width = 768;
    label.height = 192;
    const c = label.getContext("2d")!;
    c.fillStyle = green;
    c.fillRect(0, 0, 768, 192);
    c.fillStyle = gold;
    c.font = "bold 102px Arial";
    c.textAlign = "center";
    c.fillText(d ? 800 - d + " M" : "FINISH", 384, 136);
    const map = new T.CanvasTexture(label);
    map.colorSpace = T.SRGBColorSpace;
    const sign = new T.Mesh(
      new T.BoxGeometry(4, 1, 0.13),
      new T.MeshBasicMaterial({ map }),
    );
    sign.position.set(a.x, 2.45, a.z);
    sign.rotation.y = a.t + Math.PI;
    scene.add(sign);
  }
  scene.add(new T.HemisphereLight(0xfffcf6, 0xbaa889, 1.65));
  const sun = new T.DirectionalLight(0xffebca, 2.25);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -14,
    right: 14,
    bottom: -14,
    top: 14,
    near: 0.2,
    far: 75,
  });
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = 0.015;
  scene.add(sun, sun.target);
  return sun;
}
