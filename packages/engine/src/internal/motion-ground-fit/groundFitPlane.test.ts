import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { groundFitPlane } from "./groundFitPlane";

function p(x: number, y: number, z: number): IAutoMovieVector3 {
  return { x, y, z };
}

describe("groundFitPlane", () => {
  test("refuses an empty support set", () => {
    const fit = groundFitPlane([]);
    if (fit.success) assert.fail("the empty set carries no plane");
    assert.deepEqual(fit.errors.map(({ domain, path, value, reason }) => [domain, path, value, reason]),
      [["constraint", "$input", 0, "no support point carries the plane"]]);
  });
  test("recovers an exact plane y = 1 + 0.5 x - 0.25 z through its points", () => {
    const h = (x: number, z: number): number => 1 + 0.5 * x - 0.25 * z;
    const fit = groundFitPlane([p(0, h(0, 0), 0), p(2, h(2, 0), 0), p(0, h(0, 4), 4), p(2, h(2, 4), 4)]);
    assert.ok(fit.success);
    if (!fit.success) return;
    assert.deepEqual(fit.value.point, { x: 1, y: h(1, 2), z: 2 });
    assert.ok(Math.abs(fit.value.slope.x - 0.5) < 1e-15 && Math.abs(fit.value.slope.z + 0.25) < 1e-15);
    const n: number = Math.hypot(0.5, 1, 0.25);
    assert.ok(Math.abs(fit.value.normal.x + 0.5 / n) < 1e-15);
    assert.ok(Math.abs(fit.value.normal.y - 1 / n) < 1e-15);
    assert.ok(Math.abs(fit.value.normal.z - 0.25 / n) < 1e-15);
  });
  test("fits the least-squares plane, leaving zero-sum residuals", () => {
    const points: IAutoMovieVector3[] = [p(0, 0, 0), p(1, 1, 0), p(0, 0, 1), p(1, 0, 1)];
    const fit = groundFitPlane(points);
    assert.ok(fit.success);
    if (!fit.success) return;
    const { point, slope } = fit.value;
    const residual = (q: IAutoMovieVector3): number => q.y - (point.y + slope.x * (q.x - point.x) + slope.z * (q.z - point.z));
    assert.ok(Math.abs(points.reduce((s, q) => s + residual(q), 0)) < 1e-15);
    assert.ok(Math.abs(points.reduce((s, q) => s + residual(q) * (q.x - point.x), 0)) < 1e-15);
    assert.ok(Math.abs(points.reduce((s, q) => s + residual(q) * (q.z - point.z), 0)) < 1e-15);
  });
  test("tilts only along the line for collinear plan points", () => {
    const fit = groundFitPlane([p(0, 0, 0), p(1, 1, 1), p(2, 2, 2)]);
    assert.ok(fit.success);
    if (!fit.success) return;
    assert.ok(Math.abs(fit.value.slope.x - 0.5) < 1e-15 && Math.abs(fit.value.slope.z - 0.5) < 1e-15);
  });
  test("keeps a level normal for a single point", () => {
    const fit = groundFitPlane([p(3, 7, -2)]);
    assert.deepEqual(fit, { success: true, value: { point: p(3, 7, -2), normal: p(-0, 1, -0), slope: { x: 0, z: 0 } } });
  });
});
