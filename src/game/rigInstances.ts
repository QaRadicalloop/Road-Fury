import * as T from "three";

// Keep the authored hierarchy for animation. Submit repeated pieces in suit
// space, avoiding subtraction of large world coordinates at the end of the pass.
export class RigInstances {
  private sets: { parts: T.Mesh[]; mesh: T.InstancedMesh }[] = [];
  private matrix = new T.Matrix4();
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
      this.sets.push({ parts, mesh });
      root.add(mesh);
    }
  }
  sync() {
    for (const { mesh, parts } of this.sets) {
      let n = 0;
      for (const part of parts) {
        this.matrix.identity();
        let o: T.Object3D = part;
        while (o !== this.root && o.visible) {
          if (o.matrixAutoUpdate) o.updateMatrix();
          this.matrix.premultiply(o.matrix);
          o = o.parent!;
        }
        if (o === this.root) mesh.setMatrixAt(n++, this.matrix);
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
