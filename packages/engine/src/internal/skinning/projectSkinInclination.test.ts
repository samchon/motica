import assert from "node:assert/strict";
import { test } from "vitest";

import { projectSkinInclination } from "./projectSkinInclination";

/**
 * @evidence contracts/development/common.md#meaningful-documentation A surface can trade tangential compression for a smaller slope correction while preserving its in-plane skew.
 * @evidence contracts/development/testing.md#behavioral-verification In an identity frame with floor 1/2 and slope 3/4, supply a pure skew plus a diagonal whose first entry is zero. Check the floor, one active eigenvalue and two equal active eigenvalues.
 * @evidence contracts/development/testing.md#independent-expectations For normal length ρ and k active zero eigenvalues, minimize k t² + (ρ − 3t/4)². The minimum above the floor occurs at 12ρ/(16k+9). The residual vanishes on the skew. A 1e−12 tolerance covers floating-point rounding.
 */
test("projects both the in-plane differential and its normal row", (): void => {
  const frame: Float64Array = Float64Array.of(1, 0, 0, 0, 1, 0, 0, 0, 1);
  const residual: Float64Array = new Float64Array(6);
  for (const [rho, second, expected] of [
    [1, 1, 0.5],
    [2, 1, 24 / 25],
    [4, 0, 48 / 41],
  ] as const) {
    const squared: number = projectSkinInclination(
      residual, frame, 0, 0.5, 0.75, 0, 0, -1, rho, 1, second, 0,
    );
    const height: number = rho - 0.75 * expected;
    const distance: number = (2 - second) * expected ** 2 + height ** 2;
    assert.ok(Math.abs(squared - distance) < 1e-12);
    assert.ok(Math.abs(residual[0]! + expected) < 1e-12);
    assert.equal(Math.abs(residual[1]!), 0);
    assert.ok(Math.abs(residual[2]! - height) < 1e-12);
    assert.equal(Math.abs(residual[3]!), 0);
    assert.ok(Math.abs(residual[4]! + (1 - second) * expected) < 1e-12);
    assert.equal(Math.abs(residual[5]!), 0);
  }
});
