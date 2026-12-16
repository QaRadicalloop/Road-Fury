import { expect, test, vi } from "vitest";
import * as T from "three";
import { batchMotorcycle } from "../../src/game/batching";
import { World, Chunk } from "../../src/game/world";

vi.mock("../../src/game/assets", () => ({}));
vi.mock("../../src/game/city", () => ({}));
vi.mock("../../src/game/foliage", () => ({
  deciduous: {},
  fir: {},
  canopy: () => null,
}));

test("each active stretch is ready even after a jump or interrupted preload", () => {
  const world = Object.create(World.prototype) as World;
  world.jobs = new Map();
  world.chunks = Array.from({ length: 6 }, () => {
    const c = Object.create(Chunk.prototype) as Chunk;
    c.root = new T.Group();
    c.fill = function* (start) {
      this.start = start;
      this.root.userData.ready = false;
      yield;
      this.root.userData.ready = true;
    };
    return c;
  });
  let clock = 0;
  const spy = vi.spyOn(performance, "now").mockImplementation(() => ++clock);
  try {
    for (const s of [0, 120, 6200, 6210, 11999, 0]) {
      world.frame(s, 0);
      const active = world.chunks.filter((c) => c.root.visible);
      expect(active.every((c) => c.root.userData.ready)).toBe(true);
      expect(active.map((c) => c.start).sort((a, b) => a - b)).toEqual(
        [-1, 0, 1, 2, 3].map((i) => 120 * (Math.floor(s / 120) + i)),
      );
      expect(world.jobs.size).toBe(s === 6210 ? 0 : 1);
    }
  } finally {
    spy.mockRestore();
  }
});
test("rigid batches keep pivots, paint and per-part lighting", () => {
  const bike = new T.Group(),
    wheel = new T.Group();
  const geometry = new T.BoxGeometry();
  const paint = new T.Mesh(
    geometry,
    new T.MeshStandardMaterial({ name: "Lacquer" }),
  );
  const red = new T.Mesh(
    geometry,
    new T.MeshStandardMaterial({
      color: 0xff0000,
      metalness: 0.75,
      roughness: 0.25,
      emissive: 0x00ff00,
      emissiveIntensity: 2,
    }),
  );
  red.position.x = 3;
  wheel.add(red, new T.Mesh(geometry, new T.MeshStandardMaterial()), paint);
  bike.add(wheel);
  batchMotorcycle(bike);
  expect(wheel.children).toHaveLength(2);
  expect(paint.parent).toBe(wheel);
  const merged = wheel.children.find((o) => o !== paint) as T.Mesh;
  const a = merged.geometry.attributes;
  expect(a.position.getX(0)).toBe(geometry.attributes.position.getX(0) + 3);
  expect(a.surface.getX(0)).toBe(0.75);
  expect(a.surface.getY(0)).toBe(0.25);
  expect(a.lightColor.getY(0)).toBe(2);
  expect(a.color.getY(0)).toBe(0);
  expect(merged.geometry.index!.count).toBe(geometry.index!.count * 2);
});
