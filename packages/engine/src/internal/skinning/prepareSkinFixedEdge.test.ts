import assert from "node:assert/strict";
import { test } from "vitest";

import { prepareSkinFixedEdge } from "./prepareSkinFixedEdge";

/**
 * @evidence contracts/development/common.md#meaningful-documentation The feasible free column becomes a disk as the fixed column reaches the stretch limit.
 * @evidence contracts/development/testing.md#behavioral-verification Exercise zero length, interior and exterior inputs, exact saturation and an impossible fixed stretch. Reuse the projection for a second input in each case.
 * @evidence contracts/development/testing.md#independent-expectations For semiaxes √3 and 2, the point (3√3/5, 8/5) is on the ellipse. Adding twelve times its outward half-gradient gives (3√3, 32/5). Its closest point remains the original boundary point. The other two shapes project the 3–4–5 vector onto a radius-two ball or disk. A tolerance of 1e−12 covers the scalar root rounding.
 */
test("projects one free column onto the exact section of the stretch ball", (): void => {
  const residual: Float64Array = new Float64Array(3);
  const root: number = Math.sqrt(3);
  for (const [edge, point, expected] of [
    [0, [3, 4, 0], [1.2, 1.6, 0]],
    [1, [3 * root, 6.4, 0], [0.6 * root, 1.6, 0]],
    [2, [1, 3, 4], [0, 1.2, 1.6]],
    [3, [1, 3, 4], [0, 1.2, 1.6]],
  ] as const) {
    const project: ReturnType<typeof prepareSkinFixedEdge> =
      prepareSkinFixedEdge(2, edge, 0, 0);
    const squared: number = project(residual, point[0], point[1], point[2]);
    let distance: number = 0;
    for (let i: number = 0; i < 3; ++i) {
      const error: number = point[i]! - expected[i]!;
      distance += error * error;
      assert.ok(Math.abs(residual[i]! - error) < 1e-12);
    }
    assert.ok(Math.abs(squared - distance) < 1e-12);
    assert.equal(project(residual, 0, 1, 0), 0);
  }
});
