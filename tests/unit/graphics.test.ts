import { expect, test } from "vitest";
import * as T from "three";
import { RigInstances } from "../../src/game/rigInstances";
import { curvature, road } from "../../src/game/route";

test("AI uses exactly the curvature sampled by the full transform", () => {
  for (let i = -201.2; i <= 13000; i += 1.731)
    expect(curvature(i)).toBe(road(i).bend);
});

test("instancing preserves nested limb motion and first-person visibility", () => {
  const root = new T.Group(),
    hand = new T.Group();
  const a = new T.Mesh(new T.BoxGeometry(), new T.MeshStandardMaterial());
  const b = a.clone();
  hand.position.y = 2;
  hand.rotation.z = Math.PI / 2;
  a.position.x = 1;
  hand.add(a);
  root.add(hand, b);
  const rig = new RigInstances(root);
  rig.sync();
  const mesh = root.children.find(
    (o) => o instanceof T.InstancedMesh,
  ) as T.InstancedMesh;
  const matrix = new T.Matrix4();
  mesh.getMatrixAt(0, matrix);
  expect(matrix.elements[13]).toBeCloseTo(3);
  expect(mesh.count).toBe(2);
  hand.visible = false;
  rig.sync();
  expect(mesh.count).toBe(1);
  b.visible = false;
  rig.sync();
  expect(mesh.visible).toBe(false);
  hand.visible = true;
  rig.sync();
  expect(mesh.visible).toBe(true);
  rig.dispose();
  expect(root.children).toHaveLength(2);
  expect(a.layers.isEnabled(0)).toBe(true);
});
