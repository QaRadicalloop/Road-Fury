import { expect, test } from "vitest";
import * as T from "three";
import { RigInstances } from "../../src/game/rigInstances";
import { trafficTick, vehicle } from "../../src/game/traffic";
import { hash } from "../../src/game/route";
test("shared rig transforms preserve nested parts, visibility and scale", () => {
  const root = new T.Group(),
    shoulder = new T.Group(),
    glove = new T.Group();
  const geometry = new T.BoxGeometry(),
    material = new T.MeshStandardMaterial();
  const a = new T.Mesh(geometry, material),
    b = a.clone();
  root.add(shoulder);
  shoulder.add(a, glove);
  glove.add(b);
  shoulder.position.set(2, 3, 4);
  glove.scale.set(1.2, 0.9, 0.8);
  b.position.z = 3;
  const rig = new RigInstances(root);
  const batch = root.children.find(
    (o) => o instanceof T.InstancedMesh,
  ) as T.InstancedMesh;
  for (const visible of [true, false, true]) {
    shoulder.rotation.y += 0.3;
    glove.visible = visible;
    rig.sync();
    root.updateMatrixWorld(true);
    expect(batch.count).toBe(visible ? 2 : 1);
    for (let i = 0; i < batch.count; i++) {
      const transform = new T.Matrix4();
      batch.getMatrixAt(i, transform);
      transform.elements.forEach((n, j) =>
        expect(n).toBeCloseTo([a, b][i].matrixWorld.elements[j], 5),
      );
    }
  }
  rig.dispose();
  expect(root.children).toEqual([shoulder]);
});
test("recycled traffic keeps its seeded cruise speed", () => {
  const car = vehicle(1, -1000);
  trafficTick([car], 0, 0);
  expect(car.id).toBe(32);
  expect(car.v).toBe(car.dir * (10 + hash(car.id + 11) * 9));
  const cruising = car.v;
  car.v = 0;
  for (let i = 0; i < 200; i++) trafficTick([car], car.s, i / 60);
  expect(car.v).toBe(cruising);
});
