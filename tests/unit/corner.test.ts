import { describe, it, expect, vi, afterAll, beforeAll } from "vitest";
import * as T from "three";
import { bikes } from "../../src/game/config";
import { drive, fighter } from "../../src/game/physics";
import { turnLean } from "../../src/game/corner";
import { Mount } from "../../src/game/rider";

// Exercise the rendered joint transforms without a GPU or canvas rasterizer.
vi.mock("../../src/game/assets", async () => {
  const three = await import("three");
  const bike = new three.Group();
  for (const name of ["frontWheel", "rearWheel"]) {
    const wheel = new three.Group();
    wheel.name = name;
    bike.add(wheel);
  }
  return {
    models: Array(4).fill(bike),
    glow: null,
    shadow: () => new three.Mesh(),
  };
});
beforeAll(() => {
  const ctx = new Proxy({}, { get: () => () => {} });
  vi.stubGlobal("document", {
    createElement: () => ({ getContext: () => ctx }),
  });
});
afterAll(() => vi.unstubAllGlobals());

function bottom(part: T.Mesh) {
  const position = part.geometry.getAttribute("position"),
    v = new T.Vector3();
  let min = Infinity;
  for (let i = 0; i < position.count; i++)
    min = Math.min(
      min,
      v.fromBufferAttribute(position, i).applyMatrix4(part.matrixWorld).y,
    );
  return min;
}
describe("cornering", () => {
  it("builds lean with speed and responds to a bend even without steering", () => {
    expect(turnLean(1, 0, 0, false)).toBeCloseTo(0);
    expect(Math.abs(turnLean(1, 0, 6, false))).toBeLessThan(0.31);
    expect(turnLean(0, 0.016, 30, false)).toBeGreaterThan(0.8);
    const p = fighter(60, 0);
    p.v = 27;
    for (let j = 0; j < 30; j++)
      drive(p, 1, new Set(["w", "d"]), 3, false, 0, 0);
    expect(p.lean).toBeLessThan(-0.78);
    for (let j = 0; j < 50; j++)
      drive(p, 1, new Set(["w", "a"]), 3, false, 0, 0);
    expect(p.lean).toBeGreaterThan(0.75);
  });
  for (const [index, bike] of bikes.entries()) {
    it(
      bike.name +
        " holds the pegs and grips and skims the road in both directions",
      () => {
        const mount = new Mount(index, bike.color);
        for (const side of [1, -1])
          for (const braking of [0, 1])
            for (let n = 0; n <= 60; n++) {
              const lean = (turnLean(side, 0, 26, index === 0) * n) / 60;
              mount.pose({ ...fighter(0, 0), v: 26, lean, braking });
              mount.root.updateMatrixWorld();
              const inside = mount.rider.sides[side === 1 ? 1 : 0],
                outside = mount.rider.sides[side === 1 ? 0 : 1];
              const slider = bottom(inside[8]);
              expect(slider).toBeGreaterThan(0);
              expect(bottom(inside[5])).toBeGreaterThan(0);
              expect(bottom(inside[6])).toBeGreaterThan(0);
              if (Math.abs(lean) > 0.68)
                expect(bottom(inside[6])).toBeGreaterThan(slider);
              expect(
                inside[4].position.z + mount.rider.root.position.z,
              ).toBeCloseTo(side * 0.307);
              if (n === 60) {
                expect(slider).toBeLessThan(0.03);
                expect(bottom(outside[8])).toBeGreaterThan(0.45);
                expect(Math.abs(mount.rider.root.position.z)).toBeGreaterThan(
                  0.115,
                );
              }
            }
        mount.dispose();
      },
    );
  }
});
