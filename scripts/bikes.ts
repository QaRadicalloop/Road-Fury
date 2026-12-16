import * as T from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import {
  meshopt,
  dedup,
  prune,
  weld,
  simplify,
} from "@gltf-transform/functions";
import {
  MeshoptEncoder,
  MeshoptDecoder,
  MeshoptSimplifier,
} from "meshoptimizer";
import { writeFileSync } from "node:fs";
import { bikes } from "../src/game/config";
(globalThis as any).FileReader = class {
  result: any;
  onloadend: any;
  async readAsArrayBuffer(blob: Blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend();
  }
};
const pi = Math.PI,
  V = T.Vector3;
type P = [number, number, number];
function model(id: number) {
  const root = new T.Group();
  const b = bikes[id],
    B = b.base,
    classic = !id,
    V12 = id === 3,
    rr = id === 2;
  const mat = (
    name: string,
    color: number,
    metalness = 0.5,
    roughness = 0.3,
    emissive = 0,
  ) =>
    new T.MeshStandardMaterial({
      name,
      color,
      metalness,
      roughness,
      emissive,
      side: T.DoubleSide,
    });
  const paint = mat("Lacquer", b.color, 0.48, 0.17),
    steel = mat("Polished", 0xd7deea, 0.9, 0.22),
    rubber = mat("Rubber", 0x17171a, 0.05, 0.64),
    black = mat("Graphite", 0x191b20, 0.68, 0.28),
    dark = mat("Inset", 0x05060a, 0.16, 0.41),
    rim = mat(
      "Forged",
      classic ? 0xc4c5cc : id === 1 ? 0x1537b7 : 0x37383c,
      0.86,
      0.26,
    ),
    bronze = mat("Titanium", 0xa48b6b, 0.82, 0.27),
    gold = mat("Anodized", 0xffac38, 0.75, 0.23),
    glass = mat("Smoked", 0x12202b, 0.67, 0.1),
    led = mat("LED", 0xffffff, 0.15, 0.08, 0xd7ffff),
    tail = mat("Tail", 0xb20704, 0.36, 0.17, 0xf80802),
    accent = mat(
      "Stripe",
      rr ? 0x0249cb : V12 ? 0x8e0000 : id ? 0x84cafa : 0xdddddf,
      0.55,
      0.24,
    );
  let g = root;
  function add(geo: T.BufferGeometry, m: T.Material, p: P = [0, 0, 0]) {
    const o = new T.Mesh(geo, m);
    o.position.set(...p);
    g.add(o);
    return o;
  }
  function tube(points: P[], r: number, m: T.Material, n = 8) {
    return add(
      new T.TubeGeometry(
        new T.CatmullRomCurve3(points.map((p) => new V(...p))),
        points.length * 4,
        r,
        n,
        false,
      ),
      m,
    );
  }
  function rod(a: P, b: P, r: number, m: T.Material, r2 = r, n = 16) {
    let v = new V(...a),
      w = new V(...b),
      o = add(
        new T.CylinderGeometry(r2, r, v.distanceTo(w), n),
        m,
        v.clone().lerp(w, 0.5).toArray(),
      );
    o.quaternion.setFromUnitVectors(new V(0, 1, 0), w.sub(v).normalize());
    return o;
  }
  function box(p: P, d: P, m: T.Material, r = 0.008, angle = 0) {
    let o = add(new RoundedBoxGeometry(...d, 2, r), m, p);
    o.rotation.z = angle;
    return o;
  }
  function ring(p: P, R: number, r: number, m: T.Material, n = 64) {
    return add(new T.TorusGeometry(R, r, 8, n), m, p);
  }
  function oval(p: P, d: P, m: T.Material) {
    let o = add(new T.SphereGeometry(1, 24, 14), m, p);
    o.scale.set(...d);
    return o;
  }
  // Sculpted cross sections, each with its own rake and beam.
  function loft(m: T.Material, rows: number[][], power = 0.8) {
    const a: number[] = [],
      ix: number[] = [],
      n = 32,
      f = (x: number) => Math.sign(x) * Math.abs(x) ** power;
    rows.forEach(([x, y, h, w, k = 0], i) => {
      for (let j = 0; j < n; j++) {
        const t = (j * 2 * pi) / n,
          u = f(Math.cos(t)),
          v = f(Math.sin(t));
        a.push(x + u * k, y + h * u, w * v);
        let l = i * n + j,
          r = i * n + ((j + 1) % n);
        if (i) ix.push(l - n, r - n, l, r - n, r, l);
        if (j > 1 && (!i || i === rows.length - 1)) ix.push(i * n, l - 1, l);
      }
    });
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(a, 3));
    geo.setIndex(ix);
    geo.computeVertexNormals();
    return add(geo, m);
  }
  // Side panels are individually cambered along the length of the chassis.
  function panel(s: number, m: T.Material, points: P[], bulge = 0.013) {
    const a = points.map(([x, y, z]) => new V(x, y, z * s)),
      center = a.reduce((v, p) => v.add(p), new V()).divideScalar(a.length);
    center.z += s * bulge;
    let geo = new T.BufferGeometry().setFromPoints([...a, center]),
      n = a.length;
    geo.setIndex(
      a.flatMap((_, i) => (s > 0 ? [n, i, (i + 1) % n] : [n, (i + 1) % n, i])),
    );
    geo.computeVertexNormals();
    add(geo, m);
  }
  for (let front of [false, true]) {
    g = new T.Group();
    g.name = front ? "frontWheel" : "rearWheel";
    g.position.set(front ? B : -B, 0.32, 0);
    root.add(g);
    const width = classic ? 0.045 : front ? 0.068 : V12 ? 0.123 : 0.101;
    const tire = add(new T.TorusGeometry(0.264, 0.056, 28, 96), rubber);
    tire.scale.z = width / 0.056;
    ring([0, 0, 0], 0.213, 0.016, rim).scale.z = width / 0.02;
    rod([0, 0, -width * 0.94], [0, 0, width * 0.94], 0.052, black);
    for (let s of [-1, 1]) {
      const z = width * 0.85 * s;
      ring([0, 0, z], 0.219, 0.006, classic ? steel : rim);
      ring([0, 0, z], 0.212, 0.0025, classic ? black : rr ? accent : paint);
      ring([0, 0, s * width * 0.992], 0.255, 0.0015, rubber);
      for (let j = 0; j < 46; j++) {
        const point = (u: number, t: number): P => [
          (0.264 + 0.056 * Math.cos(u)) * Math.cos(t),
          (0.264 + 0.056 * Math.cos(u)) * Math.sin(t),
          width * s * Math.sin(u),
        ];
        let t = (2 * pi * (j + (s === 1 ? 0.4 : 0))) / 46;
        tube(
          [
            point(0.09, t),
            point(0.39, t + 0.036),
            point(0.65, t + 0.058),
            point(1.07, t + 0.067),
          ],
          0.0016,
          dark,
          4,
        );
      }
      for (let j = 0; j < (classic ? 5 : V12 ? 7 : 5); j++) {
        const t = (j * 2 * pi) / (classic ? 5 : V12 ? 7 : 5),
          p = (r: number, d: number, z: number): P => [
            r * Math.cos(t + d),
            r * Math.sin(t + d),
            z * s,
          ];
        rod(
          p(0.035, 0, 0.027),
          p(0.209, 0.18, width * 0.42),
          classic ? 0.014 : 0.018,
          rim,
          0.009,
          8,
        );
        if (!classic)
          rod(
            p(0.083, 0.11, 0.03),
            p(0.21, -0.13, width * 0.44),
            0.011,
            rim,
            0.007,
            8,
          );
      }
      const dz = (front ? 0.069 : 0.075) * s;
      if (classic) rod([0, 0, 0], [0, 0, dz], 0.079, steel);
      else {
        for (let r = 0.116; r < 0.151; r += 0.007)
          ring([0, 0, dz], r, 0.004, steel, 48);
        ring([0, 0, dz], 0.11, 0.009, bronze);
        for (let j = 0; j < 36; j++) {
          const t = (j * pi) / 18,
            cs = Math.cos(t),
            sn = Math.sin(t);
          if (j % 4 === 0) {
            rod(
              [0.04 * cs, 0.04 * sn, dz],
              [0.118 * cs, 0.118 * sn, dz],
              0.009,
              bronze,
              0.014,
              6,
            );
            rod(
              [0.109 * cs, 0.109 * sn, dz],
              [0.109 * cs, 0.109 * sn, dz + 0.009 * s],
              0.006,
              steel,
              0.006,
              8,
            );
          }
          for (let r of [0.124, 0.14])
            rod(
              [r * cs, r * sn, dz],
              [r * cs, r * sn, dz + 0.0048 * s],
              0.0036,
              dark,
              0.0036,
              6,
            );
        }
      }
      rod([0, 0, dz], [0, 0, dz + 0.033 * s], 0.027, steel, 0.024, 6);
    }
  }
  g = root;
  loft(
    paint,
    [
      [-0.145, 0.78, 0.026, 0.077],
      [-0.07, 0.818, 0.08, 0.133],
      [0.026, 0.848, 0.118, 0.193],
      [0.14, 0.867, 0.143, 0.21],
      [0.258, 0.87, 0.121, 0.19],
      [0.343, 0.861, 0.075, 0.135],
      [0.38, 0.84, 0.042, 0.095],
    ],
    0.83,
  );
  rod([0.16, 1.004, 0], [0.16, 1.014, 0], 0.056, steel);
  rod([0.16, 1.014, 0], [0.16, 1.016, 0], 0.04, black);
  const S = b.seat;
  if (classic) {
    box([-0.465, 0.731, 0], [0.77, 0.103, 0.256], rubber, 0.05, -0.04);
    box([-0.54, 0.657, 0], [0.67, 0.09, 0.207], paint, 0.04);
    box([-0.833, 0.68, 0], [0.1, 0.096, 0.194], tail);
    box([-0.88, 0.552, 0], [0.027, 0.134, 0.196], black, 0.006, 0.2);
    box([0.64, 0.902, 0], [0.21, 0.226, 0.232], paint, 0.06, 0.24);
    box([0.74, 0.903, 0], [0.04, 0.152, 0.214], steel, 0.018, 0.24);
    box([0.747, 0.903, 0], [0.04, 0.134, 0.193], glass, 0.018, 0.24);
    for (const side of [-1, 1]) {
      const z = side * 0.045;
      box([0.753, 0.903, z], [0.04, 0.114, 0.08], led, 0.016, 0.24);
      for (let j = -3; j <= 3; j++) {
        const t = j * 0.013;
        rod(
          [0.773 - 0.24 * t, 0.908 + t, z - 0.038],
          [0.773 - 0.24 * t, 0.908 + t, z + 0.038],
          0.002,
          steel,
          0.002,
          6,
        );
      }
    }
    box([-0.18, 0.593, 0], [0.31, 0.199, 0.254], paint, 0.045);
  } else {
    let tip = V12 ? -1 : -0.926,
      ty = rr ? 1.024 : V12 ? 0.985 : 0.959;
    loft(black, [
      [tip, ty, 0.012, 0.064],
      [tip + 0.18, ty - 0.07, 0.06, 0.118],
      [-0.48, S - 0.032, 0.072, 0.144],
      [-0.27, S - 0.081, 0.059, 0.137],
      [0.07, 0.75, 0.07, 0.119],
    ]);
    loft(
      paint,
      [
        [tip, ty, 0.008, 0.064],
        [tip + 0.067, ty - 0.01, 0.033, 0.116],
        [tip + 0.18, ty - 0.038, 0.048, 0.15],
        [-0.54, S + 0.02, 0.056, 0.16],
        [-0.3, S - 0.065, 0.041, 0.141],
        [-0.14, S - 0.079, 0.015, 0.119],
      ],
      0.65,
    );
    loft(rubber, [
      [-0.643, S + 0.095, 0.02, 0.125],
      [-0.52, S + 0.065, 0.043, 0.151],
      [-0.43, S, 0.034, 0.162],
      [-0.32, S - 0.024, 0.03, 0.156],
      [-0.179, S - 0.02, 0.026, 0.13],
      [-0.075, S + 0.004, 0.032, 0.112],
    ]);
    box([tip + 0.016, ty - 0.019, 0], [0.048, 0.036, 0.193], tail, 0.012, 0.27);
    loft(black, [
      [-0.36, 0.223, 0.024, 0.132],
      [-0.16, 0.247, 0.097, 0.188],
      [0.18, 0.265, 0.105, 0.202],
      [0.315, 0.37, 0.092, 0.136, -0.027],
    ]);
    loft(
      paint,
      [
        [-0.375, 0.224, 0.009, 0.148],
        [-0.139, 0.213, 0.056, 0.197],
        [0.16, 0.224, 0.062, 0.211],
        [0.29, 0.285, 0.044, 0.19, 0.026],
        [0.362, 0.423, 0.026, 0.133],
      ],
      0.52,
    );
    loft(black, [
      [0.232, 0.672, 0.142, 0.156],
      [0.369, 0.704, 0.178, 0.206],
      [0.541, 0.821, 0.123, 0.222],
      [0.704, 0.873, 0.059, 0.17],
      [0.82, 0.876, 0.022, 0.066],
    ]);
    let nose = V12 ? 0.893 : rr ? 0.815 : 0.836;
    loft(
      paint,
      [
        [0.32, 0.822, 0.034, 0.166],
        [0.44, 0.859, 0.081, 0.229],
        [0.571, 0.927, 0.096, 0.235, -0.08],
        [0.703, 0.932, 0.071, 0.194, -0.076],
        [nose - 0.059, 0.914, 0.045, 0.132, -0.041],
        [nose, 0.891, 0.018, 0.048, -0.015],
      ],
      0.74,
    );
    loft(
      glass,
      [
        [0.323, 1.163, 0.006, 0.127],
        [0.379, 1.141, 0.028, 0.158],
        [0.51, 1.071, 0.048, 0.187],
        [0.634, 0.99, 0.037, 0.167],
        [0.714, 0.957, 0.009, 0.113],
      ],
      0.84,
    );
    box([0.392, 0.984, 0], [0.062, 0.087, 0.225], black, 0.012, 0.43);
    box([0.357, 0.997, 0], [0.01, 0.057, 0.185], glass, 0.004, 0.43);
  }
  box([0.079, 0.493, 0], [0.324, 0.365, 0.282], black, 0.08, -0.26);
  for (let j = 0; j < 10; j++)
    box(
      [0.112 + j * 0.009, 0.48 + j * 0.021, 0],
      [0.253, 0.013, 0.331],
      classic ? steel : black,
      0.005,
      -0.28,
    );
  for (let s of [-1, 1]) {
    const pt = (x: number, y: number, z: number): P => [x, y, z * s];
    tube(
      [pt(-B, 0.32, 0.095), pt(-0.38, 0.366, 0.123), pt(-0.13, 0.435, 0.116)],
      classic ? 0.024 : 0.045,
      classic ? steel : rim,
    );
    rod(
      pt(-0.187, 0.43, 0.124),
      pt(0.32, 0.821, 0.134),
      0.045,
      classic ? black : rim,
      0.061,
    );
    rod(pt(-0.232, 0.469, 0.119), pt(-0.522, 0.73, 0.104), 0.021, steel);
    rod(pt(-0.195, 0.452, 0.117), pt(-0.083, 0.757, 0.13), 0.027, black);
    rod(pt(-0.27, 0.32, 0.104), pt(-0.27, 0.32, 0.257), 0.016, steel);
    rod(
      pt(0.005, 0.384, 0.135),
      pt(0.005, 0.384, 0.187),
      0.127,
      bronze,
      0.108,
      36,
    );
    ring(pt(0.005, 0.384, 0.189), 0.085, 0.004, black);
    for (let j = 0; j < 9; j++)
      rod(
        pt(
          0.005 + 0.099 * Math.cos(j * 0.698),
          0.384 + 0.099 * Math.sin(j * 0.698),
          0.181,
        ),
        pt(
          0.005 + 0.099 * Math.cos(j * 0.698),
          0.384 + 0.099 * Math.sin(j * 0.698),
          0.191,
        ),
        0.007,
        steel,
        0.007,
        6,
      );
    const fork = (u: number) => pt(B - u * 0.392, 0.32 + u, 0.101);
    rod(fork(0), fork(0.268), 0.029, black, 0.035);
    for (const t of [0.032, 0.051, 0.175, 0.191, 0.255])
      rod(fork(t), fork(t + 0.008), 0.036, t === 0.255 ? gold : steel);
    for (const y of [0.305, 0.335])
      rod(
        pt(B - 0.019, y, 0.118),
        pt(B - 0.019, y, 0.14),
        0.006,
        steel,
        0.006,
        6,
      );
    tube(
      [
        pt(B - 0.132, 0.413, 0.11),
        pt(B - 0.176, 0.56, 0.139),
        pt(0.41, 0.777, 0.135),
        pt(0.4, b.bar, 0.208),
      ],
      0.005,
      black,
    );
    rod(pt(0.31, b.bar, 0.371), pt(0.299, b.bar, 0.395), 0.022, black, 0.018);
    rod(pt(0.303, b.bar, 0.384), pt(0.302, b.bar, 0.39), 0.022, gold);
    rod(fork(0.245), fork(0.43), 0.021, steel);
    rod(fork(0.37), fork(0.633), 0.033, classic ? steel : gold);
    for (let u of [0.046, 0.23, 0.39, 0.53, 0.58])
      rod(fork(u), fork(u + 0.018), 0.036, rim);
    if (!classic)
      box(
        pt(B - 0.133, 0.385, 0.081),
        [0.062, 0.123, 0.055],
        V12 ? paint : gold,
        0.018,
        -0.36,
      );
    tube(
      [fork(0.07), pt(B - 0.152, 0.493, 0.152), pt(0.424, 0.91, 0.148)],
      0.007,
      dark,
    );
    tube(
      [pt(0.425, 0.91, 0.01), pt(0.366, b.bar, 0.192), pt(0.315, b.bar, 0.37)],
      0.014,
      steel,
    );
    rod(pt(0.36, b.bar, 0.225), pt(0.307, b.bar, 0.371), 0.021, rubber);
    tube(
      [
        pt(0.399, b.bar, 0.201),
        pt(0.419, b.bar, 0.24),
        pt(0.393, b.bar, 0.375),
      ],
      0.008,
      steel,
    );
    tube(
      [
        pt(classic ? 0.56 : 0.545, classic ? 0.954 : 1.014, 0.163),
        pt(0.52, 1.079, 0.286),
        pt(0.458, 1.108, 0.367),
      ],
      0.011,
      black,
    );
    oval(pt(0.448, 1.112, 0.378), [0.037, 0.032, 0.078], black).rotation.y =
      s * 0.36;
    oval(pt(0.422, 1.113, 0.369), [0.018, 0.027, 0.067], glass).rotation.y =
      s * 0.36;
    if (classic) {
      tube(
        [
          pt(-0.5, 0.765, 0.147),
          pt(-0.785, 0.825, 0.148),
          pt(-0.944, 0.806, 0.134),
        ],
        0.012,
        steel,
      );
      rod(pt(-0.62, 0.321, 0.12), pt(-0.489, 0.648, 0.12), 0.025, black);
      for (let i = 0; i < 15; i++)
        ring(
          pt(-0.598 + i * 0.006, 0.39 + i * 0.016, 0.12),
          0.031,
          0.005,
          steel,
          16,
        ).rotation.x = pi / 2;
      panel(
        s,
        steel,
        [
          [-0.061, 0.791, 0.141],
          [0.04, 0.833, 0.202],
          [0.159, 0.879, 0.214],
          [0.306, 0.891, 0.18],
          [0.171, 0.842, 0.215],
          [0.015, 0.799, 0.195],
        ],
        0.004,
      );
      oval(pt(0.664, 0.792, 0.17), [0.042, 0.025, 0.033], gold);
    } else {
      // Radiator fins, sculpted air ducts and fairing fasteners.
      const fair = V12 ? 0.276 : rr ? 0.26 : 0.248;
      for (let j = 0; j < 13; j++) {
        const y = 0.44 + 0.016 * j;
        rod(
          pt(0.373 + (y - 0.44) * 0.32, y, 0.004),
          pt(0.373 + (y - 0.44) * 0.32, y, 0.14),
          0.005,
          black,
          0.005,
          6,
        );
      }
      for (const [x, y, z] of [
        [0.364, 0.781, fair + 0.034],
        [0.161, 0.722, fair + 0.026],
        [0.061, 0.324, 0.234],
        [0.483, 0.838, 0.261],
      ]) {
        rod(pt(x, y, z - 0.018), pt(x, y, z), 0.008, steel, 0.008, 8);
        rod(pt(x, y, z), pt(x, y, z + 0.001), 0.004, dark, 0.004, 6);
      }
      for (let j = 0; j < 3; j++) {
        const y = 0.665 - j * 0.026;
        tube(
          [
            pt(0.159 + j * 0.02, y, fair + 0.001),
            pt(0.262, y + 0.014, fair + 0.014),
            pt(0.355 - j * 0.022, y + 0.032, fair + 0.02),
          ],
          0.005,
          black,
        );
      }
      let w = V12 ? 0.276 : rr ? 0.26 : 0.248;
      if (s === 1) {
        loft(
          black,
          [
            [-0.25, 0.49, 0.14, 0.119],
            [-0.13, 0.496, 0.241, 0.153],
            [0.147, 0.521, 0.239, 0.208],
            [0.274, 0.535, 0.225, 0.203],
            [0.415, 0.653, 0.163, 0.15, 0.049],
          ],
          0.67,
        );
        loft(
          paint,
          [
            [-0.125, 0.664, 0.018, 0.147],
            [-0.052, 0.664, 0.057, 0.202],
            [0.104, 0.679, 0.094, w - 0.023],
            [0.288, 0.728, 0.119, w + 0.004, 0.039],
            [0.417, 0.804, 0.127, w, 0.064],
            [0.551, 0.85, 0.101, 0.226, 0.054],
            [0.708, 0.891, 0.046, 0.163, 0.038],
          ],
          0.71,
        );
        loft(
          paint,
          [
            [-0.303, 0.222, 0.038, 0.144],
            [-0.145, 0.25, 0.071, 0.19],
            [0.029, 0.298, 0.125, 0.214, 0.055],
            [0.156, 0.405, 0.21, 0.225, 0.098],
            [0.292, 0.491, 0.204, 0.211, 0.094],
            [0.359, 0.551, 0.104, 0.157, 0.041],
          ],
          0.72,
        );
      }
      const vent = rr ? 0.57 : V12 ? 0.465 : 0.525;
      panel(
        s,
        dark,
        [
          [0.04, 0.645, w - 0.022],
          [0.323, 0.71, w + 0.021],
          [0.409, 0.724, w + 0.006],
          [0.274, vent, w - 0.006],
          [0.171, vent - 0.047, w - 0.016],
          [0.103, 0.557, w - 0.019],
        ],
        0.004,
      );
      if (V12) {
        for (let j = 0; j < 4; j++) {
          let t = j * 0.037;
          rod(
            pt(0.132 + t, 0.608 + t * 0.26, w + 0.013),
            pt(0.182 + t, 0.637 + t * 0.27, w + 0.019),
            0.006,
            bronze,
            0.003,
          );
        }
        tube(
          [
            pt(0.008, 0.688, 0.238),
            pt(0.232, 0.736, 0.29),
            pt(0.45, 0.813, 0.273),
            pt(0.625, 0.891, 0.208),
          ],
          0.005,
          accent,
        );
      } else {
        panel(
          s,
          accent,
          [
            [-0.041, 0.672, 0.212],
            [0.206, 0.763, w + 0.021],
            [0.461, 0.863, w + 0.017],
            [0.376, 0.786, w + 0.033],
            [0.174, 0.69, w + 0.026],
          ],
          0.003,
        );
        if (rr) {
          panel(
            s,
            tail,
            [
              [0.04, 0.672, w - 0.008],
              [0.341, 0.787, w + 0.052],
              [0.286, 0.73, w + 0.052],
              [0.185, 0.692, w + 0.045],
            ],
            0.002,
          );
          panel(
            s,
            accent,
            [
              [-0.151, 0.25, 0.193],
              [0.131, 0.336, 0.237],
              [0.327, 0.509, 0.228],
              [0.269, 0.356, 0.224],
              [0.077, 0.243, 0.227],
            ],
            0.004,
          );
        } else
          for (let j = 0; j < 3; j++)
            rod(
              pt(0.105 + j * 0.04, 0.439, 0.229),
              pt(0.15 + j * 0.04, 0.514, 0.234),
              0.009,
              black,
            );
      }
      const n = V12 ? 0.893 : rr ? 0.815 : 0.836;
      panel(s, black, [
        [n - 0.02, 0.901, 0.034],
        [n - 0.095, 0.982, 0.107],
        [0.554, 1.018, 0.182],
        [0.52, 0.946, 0.245],
        [n - 0.16, 0.934, 0.24],
        [n - 0.043, 0.91, 0.152],
      ]);
      tube(
        [
          pt(0.418, 1.139, 0.108),
          pt(0.536, 1.079, 0.164),
          pt(0.688, 0.996, 0.162),
          pt(n - 0.038, 0.932, 0.104),
        ],
        0.009,
        rr ? tail : accent,
      );
      for (const [x, y, z] of [
        [0.462, 1.112, 0.146],
        [0.608, 1.04, 0.168],
        [0.704, 0.989, 0.161],
      ])
        oval(pt(x, y, z), [0.008, 0.008, 0.008], steel);
      oval(pt(n - 0.035, 0.886, 0.032), [0.035, 0.024, 0.048], dark);
      tube(
        [
          pt(n - 0.035, 0.88, 0.041),
          pt(n - 0.078, 0.9, 0.167),
          pt(0.625, 0.948, 0.227),
        ],
        0.032,
        dark,
      );
      tube(
        [
          pt(n - 0.002, 0.884, 0.05),
          pt(n - 0.052, 0.896, 0.188),
          pt(0.644, 0.948, 0.255),
        ],
        V12 ? 0.008 : 0.009,
        led,
      );
      tube(
        [
          pt(n - 0.032, 0.87, 0.089),
          pt(n - 0.07, 0.876, 0.175),
          pt(0.742, 0.904, 0.209),
        ],
        0.005,
        led,
      );
      if (!V12) oval(pt(n - 0.06, 0.912, 0.156), [0.031, 0.026, 0.039], led);
      tube(
        [
          pt(-0.139, 0.44, 0.188),
          pt(-0.251, 0.581, 0.184),
          pt(-0.514, 0.793, 0.16),
        ],
        0.013,
        steel,
      );
    }
    if (s === -1 || V12) {
      tube(
        [
          pt(0.2, 0.56, 0.061),
          pt(0.31, 0.282, 0.09),
          pt(0.203, 0.194, 0.112),
          pt(-0.259, 0.247, 0.124),
          pt(-0.389, 0.316, 0.176),
        ],
        classic ? 0.027 : 0.035,
        bronze,
      );
      let end = classic ? -0.905 : V12 ? -0.663 : -0.795,
        h = classic ? 0.341 : V12 ? 0.437 : 0.489;
      rod(
        pt(-0.35, 0.309, 0.176),
        pt(end, h, 0.21),
        classic ? 0.046 : 0.069,
        classic ? steel : black,
        classic ? 0.052 : 0.092,
        24,
      );
      // Brushed straps and rolled lip around the silencer.
      const band = (t: number): P =>
        pt(
          -0.35 + (end + 0.35) * t,
          0.309 + (h - 0.309) * t,
          0.176 + 0.034 * t,
        );
      for (const t of [0.155, 0.87, 0.97]) {
        const radius = classic ? 0.049 + 0.006 * t : 0.071 + 0.023 * t;
        rod(band(t), band(t + 0.028), radius, steel, radius, 24);
      }
      rod(
        pt(end, h, 0.21),
        pt(end - 0.036, h + 0.013, 0.211),
        classic ? 0.051 : 0.089,
        steel,
        0.048,
      );
      rod(
        pt(end - 0.035, h + 0.013, 0.211),
        pt(end - 0.045, h + 0.016, 0.211),
        0.039,
        dark,
      );
    }
  }
  for (let front of [true, false]) {
    let x = front ? B : -B;
    let rows = [];
    for (let i = 0; i <= 20; i++) {
      let t = front ? -0.96 + i * 0.081 : -1.22 + i * 0.103;
      rows.push([
        x + 0.369 * Math.sin(t),
        0.32 + 0.369 * Math.cos(t),
        0.014,
        classic ? 0.066 : front ? 0.095 : 0.111,
      ]);
    }
    // Wrap the tire crown with tapered shoulders instead of a flat strip.
    const shell: number[] = [],
      inds: number[] = [];
    for (let i = 0; i <= 20; i++) {
      const t = front ? -0.96 + i * 0.081 : -1.22 + i * 0.103;
      for (let j = 0; j <= 16; j++) {
        const u = (j - 8) / 8;
        const rad =
          0.355 - (classic ? 0.028 : 0.044) * u * u - 0.014 * Math.pow(u, 8);
        const w = rows[i][3] * (1 - 0.19 * Math.pow((i - 10) / 10, 4));
        shell.push(x + rad * Math.sin(t), 0.32 + rad * Math.cos(t), u * w);
        const a = i * 17 + j;
        if (i && j) inds.push(a - 18, a - 17, a, a - 18, a, a - 1);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(shell, 3));
    geo.setIndex(inds);
    geo.computeVertexNormals();
    add(geo, front && !rr ? paint : black);
    if (front)
      for (const s of [-1, 1]) {
        const w = classic ? 0.072 : 0.098;
        panel(s, classic ? steel : black, [
          [B - 0.185, 0.605, w],
          [B - 0.058, 0.65, w],
          [B + 0.015, 0.64, w],
          [B - 0.055, 0.493, 0.118],
          [B - 0.102, 0.471, 0.127],
        ]);
        tube(
          [
            [B - 0.133, 0.6, s * (w + 0.011)],
            [B - 0.083, 0.579, s * 0.119],
            [B - 0.078, 0.501, s * 0.129],
          ],
          0.004,
          classic ? black : accent,
        );
        for (const y of [0.516, 0.557]) {
          const ax = B - 0.392 * (y - 0.32);
          rod([ax, y, s * 0.127], [ax, y, s * 0.146], 0.008, steel, 0.008, 6);
        }
      }
  }
  // Batch fixed parts by finish, preserving wheel pivots.
  for (let group of [
    root,
    ...root.children.filter((x) => x instanceof T.Group),
  ]) {
    const batches = new Map<T.Material, T.BufferGeometry[]>();
    for (let o of [...group.children])
      if (o instanceof T.Mesh) {
        o.updateMatrix();
        let geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
        geo.deleteAttribute("uv");
        geo.applyMatrix4(o.matrix);
        if (!batches.has(o.material)) batches.set(o.material, []);
        batches.get(o.material)!.push(geo);
        group.remove(o);
      }
    for (let [material, list] of batches)
      group.add(new T.Mesh(mergeGeometries(list), material));
  }
  return root;
}
async function main() {
  await Promise.all([
    MeshoptEncoder.ready,
    MeshoptDecoder.ready,
    MeshoptSimplifier.ready,
  ]);
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({
      "meshopt.encoder": MeshoptEncoder,
      "meshopt.decoder": MeshoptDecoder,
    });
  let manifest = [];
  for (let i = 0; i < 4; i++) {
    const raw = (await new GLTFExporter().parseAsync(model(i), {
      binary: true,
    })) as ArrayBuffer;
    for (let low of [false, true]) {
      const doc = await io.readBinary(new Uint8Array(raw));
      await doc.transform(dedup(), weld(), prune());
      if (low)
        await doc.transform(
          simplify({ simplifier: MeshoptSimplifier, ratio: 0.1, error: 0.015 }),
        );
      await doc.transform(
        meshopt({ encoder: MeshoptEncoder, level: "medium" }),
      );
      const path = "public/assets/bike" + i + (low ? "-lod" : "") + ".glb";
      await io.write(path, doc);
      let triangles = 0;
      for (let m of doc.getRoot().listMeshes())
        for (let p of m.listPrimitives())
          triangles += (p.getIndices()?.getCount() || 0) / 3;
      console.log(path, triangles);
      manifest.push({ name: bikes[i].name, path, triangles, low });
    }
  }
  writeFileSync("public/assets/bikes.json", JSON.stringify(manifest, null, 2));
}
main();
