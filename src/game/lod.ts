import * as T from "three";
import type { Mount } from "./rider";
import { fighter } from "./physics";

// Freeze small distant competitors into a single indexed draw packet. The
// original rig takes over again before another rider is within striking range.
const cache = new Map<string, T.BufferGeometry>();
const finish = new T.MeshLambertMaterial({
  vertexColors: true,
  side: T.DoubleSide,
});
export function distant(m: Mount) {
  const key = m.index + "-" + m.rider.color;
  let geo = m.rider.look ? undefined : cache.get(key);
  if (!geo) {
    m.pose({ ...fighter(0, 0), v: 30 });
    m.body.updateMatrixWorld(true);
    const points: number[] = [],
      normals: number[] = [],
      indices: number[] = [],
      colors: number[] = [];
    const v = new T.Vector3(),
      normal = new T.Matrix3();
    m.body.traverse((o) => {
      if (!(o instanceof T.Mesh) || o.material.alphaTest > 0.2) return;
      const g = o.geometry,
        p = g.attributes.position,
        n = g.attributes.normal,
        idx = g.index;
      const base = points.length / 3;
      normal.getNormalMatrix(o.matrixWorld);
      let c = o.material.color;
      if (o.material.map)
        c = o.material.userData.tint
          ? new T.Color(o.material.userData.tint)
          : o.parent === m.rider.head
            ? new T.Color(m.rider.color)
            : new T.Color(0x242b38);
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
        points.push(v.x, v.y, v.z);
        v.fromBufferAttribute(n, i).applyNormalMatrix(normal);
        normals.push(v.x, v.y, v.z);
        const tint = g.attributes.color;
        if (tint) colors.push(tint.getX(i), tint.getY(i), tint.getZ(i));
        else colors.push(c.r, c.g, c.b);
      }
      for (let i = 0; i < (idx?.count ?? p.count); i++)
        indices.push(base + (idx ? idx.getX(i) : i));
    });
    geo = new T.BufferGeometry();
    geo.setIndex(indices);
    for (const [name, data] of [
      ["position", points],
      ["normal", normals],
      ["color", colors],
    ] as const)
      geo.setAttribute(name, new T.Float32BufferAttribute(data, 3));
    if (!m.rider.look) cache.set(key, geo);
  }
  return new T.Mesh(geo, finish);
}
