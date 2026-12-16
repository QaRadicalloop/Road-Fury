import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { Vehicle } from "./traffic";
import { shadow } from "./assets";
import { batchMotorcycle } from "./batching";
import { RigInstances } from "./rigInstances";
import { Mount } from "./rider";
import { fighter } from "./physics";
const library = new Map<string, T.Group>();
export function car(c: Vehicle, police = false, quality = 2) {
  const k = c.k,
    key =
      k +
      "-" +
      (k <= 2 ? c.id % 5 : 0) +
      "-" +
      police +
      "-" +
      Number(quality > 0);
  if (library.has(key)) return library.get(key)!.clone();
  const g = new T.Group();
  if (k >= 5) {
    let bike = new Mount(k === 6 ? 1 : 0, police ? 0x293f6f : 0x764331, true);
    bike.pose(fighter(0, 0));
    new RigInstances(bike.rider.root).sync();
    bike.root.rotation.y = Math.PI / 2;
    bike.root.scale.setScalar(k === 5 ? 0.81 : 1);
    g.add(bike.root);
  } else {
    const paints = [0xc2bbac, 0xb42912, 0x263552, 0xe6e6e6, 0x555555];
    let w = c.w * 2,
      l = c.len * 2,
      body = police ? 0xeeeeee : paints[c.id % 5],
      glass = 0x172733,
      black = 0x141319;
    const batches = new Map<number, T.BufferGeometry[]>();
    function add(
      x: number,
      y: number,
      z: number,
      a: number,
      b: number,
      d: number,
      color: number,
      r = 0,
      tyre = false,
    ) {
      let geo = tyre
        ? new T.CylinderGeometry(a, a, d, 16).rotateZ(Math.PI / 2)
        : r && quality > 0
          ? new RoundedBoxGeometry(a, b, d, 1, r)
          : new T.BoxGeometry(a, b, d);
      geo.translate(x, y, z);
      if (!batches.has(color)) batches.set(color, []);
      batches.get(color)!.push(geo.index ? geo.toNonIndexed() : geo);
    }
    if (k < 2) {
      add(0, 0.688, 0, w, 0.785, l, body, 0.184);
      add(
        0,
        1.153,
        k ? 0.28 : 0.19,
        w * 0.891,
        k ? 0.89 : 0.71,
        l * (k ? 0.743 : 0.593),
        glass,
        0.26,
      );
      add(
        0,
        k ? 1.63 : 1.496,
        0.245,
        w * 0.797,
        0.095,
        l * (k ? 0.698 : 0.466),
        body,
        0.069,
      );
      add(0, 0.359, 0, w * 0.97, 0.157, l + 0.025, black, 0.039);
      for (let s of [-1, 1]) {
        add(s * w * 0.432, 1.278, 0, 0.083, 0.53, 0.115, body);
        add(s * w * 0.52, 1.06, -0.78, 0.192, 0.109, 0.191, body, 0.038);
      }
    } else if (k === 4) {
      add(0, 0.64, 0, w, 0.69, l, 0x197437, 0.13);
      add(0, 1.264, 0, w * 0.97, 0.81, l * 0.89, glass, 0.14);
      add(0, 1.74, 0, w, 0.259, l, 0xffbd08, 0.119);
    } else if (k === 2) {
      add(0, 1.64, 0.75, w, 2.64, l - 1.68, 0xab572e, 0.06);
      add(0, 1.24, -l * 0.36, w, 1.97, 2, body, 0.137);
      add(0, 1.79, -l * 0.38, w + 0.01, 0.655, 1.91, glass, 0.067);
      for (let j = -4; j <= 4; j++)
        add(j * 0.228, 1.804, l * 0.49, 0.039, 2.27, 0.058, 0xc69a72);
    } else {
      add(0, 1.7, 0, w, 2.91, l, 0xe9b44a, 0.26);
      for (let j = 0; j < 9; j++)
        add(0, 2.208, (j - 4) * 1.063, w + 0.033, 1.05, 0.968, glass, 0.064);
      add(0, 2.023, 0, w * 0.877, 1.195, l + 0.015, glass, 0.072);
    }
    for (let s of [-1, 1]) {
      add(
        s * w * 0.35,
        0.768,
        l * 0.5,
        w * 0.203,
        0.164,
        0.042,
        0xff2515,
        0.018,
      );
      add(
        s * w * 0.35,
        0.768,
        -l * 0.5,
        w * 0.199,
        0.178,
        0.054,
        0xfff8d6,
        0.02,
      );
      for (let z of [-l * 0.332, l * 0.33]) {
        add(s * w * 0.45, 0.337, z, 0.341, 0, 0.229, black, 0, true);
        if (quality)
          add(s * w * 0.51, 0.337, z, 0.192, 0, 0.045, 0xa7a9af, 0, true);
      }
    }
    add(0, 0.569, l * 0.5, 0.47, 0.131, 0.06, 0xffe2a0);
    for (const [color, geos] of batches) {
      const m = new T.Mesh(
        mergeGeometries(geos),
        new T.MeshStandardMaterial({
          color,
          roughness: color === glass ? 0.09 : 0.35,
          metalness: 0.47,
          emissive: color === 0xff2515 ? 0xa30802 : 0,
        }),
      );
      m.castShadow = true;
      g.add(m);
    }
    batchMotorcycle(g, true);
    let shade = shadow();
    shade.scale.set(w * 0.52, l * 1.39, 1);
    g.add(shade);
  }
  if (police)
    for (let i of [-1, 1]) {
      let light = new T.Mesh(
        new T.BoxGeometry(0.35, 0.15, 0.21),
        new T.MeshBasicMaterial({ color: i < 0 ? 0xff0011 : 0x118aff }),
      );
      light.name = i < 0 ? "red" : "blue";
      light.position.set(i * 0.235, k >= 5 ? 1.07 : 1.77, k >= 5 ? 0.76 : 0);
      g.add(light);
    }
  library.set(key, g);
  return g.clone();
}
