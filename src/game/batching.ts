import * as T from "three";

// Bake rigid part transforms and material parameters into vertex attributes.
// Each pivot still moves independently. Painted panels stay separate so damage
// can vary per bike without modifying shared buffers.
const finish = new T.MeshStandardMaterial({
  vertexColors: true,
  side: T.DoubleSide,
});
finish.onBeforeCompile = (shader) => {
  shader.vertexShader =
    "attribute vec2 surface;attribute vec3 lightColor;varying vec2 vSurface;varying vec3 vLamp;\n" +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nvSurface=surface;vLamp=lightColor;",
    );
  shader.fragmentShader =
    "varying vec2 vSurface;varying vec3 vLamp;\n" +
    shader.fragmentShader.replace(
      "#include <metalnessmap_fragment>",
      "#include <metalnessmap_fragment>\nmetalnessFactor=vSurface.x;roughnessFactor=vSurface.y;totalEmissiveRadiance=vLamp;",
    );
};
const carFinish = new T.MeshStandardMaterial({ vertexColors: true });
carFinish.onBeforeCompile = finish.onBeforeCompile;
export function batchMotorcycle(root: T.Object3D, traffic = false) {
  const nodes: T.Object3D[] = [];
  root.traverse((o) => {
    if (o.children.length > 1) nodes.push(o);
  });
  for (const node of nodes) {
    const parts = node.children.filter(
      (o): o is T.Mesh<T.BufferGeometry, T.MeshStandardMaterial> =>
        o instanceof T.Mesh &&
        o.material instanceof T.MeshStandardMaterial &&
        o.material.name !== "Lacquer" &&
        !o.material.map,
    );
    if (parts.length < 2) continue;
    const count = parts.reduce(
      (n, p) => n + p.geometry.attributes.position.count,
      0,
    );
    const g = new T.BufferGeometry(),
      index: number[] = [];
    const attr = (name: string, size = 3) => {
      const a = new T.BufferAttribute(new Float32Array(size * count), size);
      g.setAttribute(name, a);
      return a;
    };
    const pos = attr("position"),
      normal = attr("normal"),
      color = attr("color"),
      lamp = attr("lightColor"),
      surface = attr("surface", 2);
    const v = new T.Vector3(),
      n = new T.Matrix3();
    let base = 0;
    for (const part of parts) {
      const { geometry, material: m } = part,
        { position: p, normal: norm } = geometry.attributes;
      part.updateMatrix();
      n.getNormalMatrix(part.matrix);
      const light = m.emissive.clone().multiplyScalar(m.emissiveIntensity);
      for (let j = 0; j < p.count; j++) {
        const i = base + j;
        v.fromBufferAttribute(p, j).applyMatrix4(part.matrix);
        pos.setXYZ(i, v.x, v.y, v.z);
        v.fromBufferAttribute(norm, j).applyMatrix3(n).normalize();
        normal.setXYZ(i, v.x, v.y, v.z);
        color.setXYZ(i, m.color.r, m.color.g, m.color.b);
        lamp.setXYZ(i, light.r, light.g, light.b);
        surface.setXY(i, m.metalness, m.roughness);
      }
      const ix = geometry.index;
      for (let j = 0; j < (ix?.count ?? p.count); j++)
        index.push(base + (ix ? ix.getX(j) : j));
      base += p.count;
      node.remove(part);
    }
    g.setIndex(index);
    const mesh = new T.Mesh(g, traffic ? carFinish : finish);
    mesh.castShadow = true;
    mesh.receiveShadow = !traffic;
    node.add(mesh);
  }
}
