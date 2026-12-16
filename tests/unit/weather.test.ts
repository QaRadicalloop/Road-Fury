import { expect, it } from "vitest";
import { forecast } from "../../src/game/weather";
it("matches selected weather, including automatic rain and tunnel cover", () => {
  expect(forecast(0, 0, 0).storm).toBe(0);
  expect(forecast(0, 3200, 0).rain).toBeGreaterThan(0.75);
  expect(forecast(0, 7000, 0).rain).toBe(0);
  expect(forecast(1, 3200, 0).day).toBe(0);
  expect(forecast(2, 3200, 0).wet).toBe(0);
  expect(forecast(3, 350, 0).wet).toBe(1);
  expect(forecast(3, 10700, 0).rain).toBe(0);
});
