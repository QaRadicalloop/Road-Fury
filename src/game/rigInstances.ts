import * as T from "three";

// Keep the authored hierarchy for animation. Submit repeated pieces in suit
// space, avoiding subtraction of large world coordinates at the end of the pass.
export class RigInstances {
  private sets: {
    parts: T.Mesh[];
    indices: number[];
    mesh: T.InstancedMesh;
  }[] = [];
  // Shared parents (helmet, torso, gloves) only need one local transform
  // per pose, even when many different material batches reference them.
  private nodes: {
    part: T.Object3D;
    parent: number;
    matrix: T.Matrix4;
    visible: boolean;
  }[] = [];
  private indices = new Map<T.Object3D, number>();
  private register(part: T.Object3D): number {
    if (part === this.root) return -1;
    const known = this.indices.get(part);
    if (known !== undefined) return known;
    const parent = this.register(part.parent!);
    const index =
      this.nodes.push({
        part,
        parent,
        matrix: new T.Matrix4(),
        visible: true,
      }) - 1;
    this.indices.set(part, index);
    return index;
  }
  constructor(private root: T.Group) {
    const sets = new Map<string, T.Mesh[]>();
    root.traverse((o) => {
      if (
        !(o instanceof T.Mesh) ||
        Array.isArray(o.material) ||
        o.material.transparent
      )
        return;
      const key = [
        o.geometry.id,
        o.material.id,
        o.castShadow,
        o.receiveShadow,
      ].join("/");
      let list = sets.get(key);
      if (!list) sets.set(key, (list = []));
      list.push(o);
    });
    for (const parts of sets.values()) {
      if (parts.length < 2) continue;
      const first = parts[0],
        mesh = new T.InstancedMesh(
          first.geometry,
          first.material,
          parts.length,
        );
      mesh.castShadow = first.castShadow;
      mesh.receiveShadow = first.receiveShadow;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      for (const part of parts) part.layers.disableAll();
      this.sets.push({
        parts,
        mesh,
        indices: parts.map((p) => this.register(p)),
      });
      root.add(mesh);
    }
    this.indices.clear();
  }
  sync() {
    for (const node of this.nodes) {
      const { part, parent, matrix } = node;
      const base = parent < 0 ? undefined : this.nodes[parent];
      node.visible = part.visible && (!base || base.visible);
      if (!node.visible) continue;
      if (part.matrixAutoUpdate) part.updateMatrix();
      if (base) matrix.multiplyMatrices(base.matrix, part.matrix);
      else matrix.copy(part.matrix);
    }
    for (const { mesh, indices } of this.sets) {
      let n = 0;
      for (const index of indices) {
        const node = this.nodes[index];
        if (node.visible) mesh.setMatrixAt(n++, node.matrix);
      }
      mesh.visible = n > 0;
      mesh.count = n;
      if (!n) continue;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }
  dispose() {
    for (const { mesh, parts } of this.sets) {
      mesh.removeFromParent();
      mesh.dispose();
      for (const part of parts) part.layers.enable(0);
    }
  }
}
