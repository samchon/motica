import assert from "node:assert/strict";
import { test } from "vitest";

import { prepareSkinPoisson } from "./prepareSkinPoisson";

/**
 * @evidence contracts/development/common.md#meaningful-documentation A screened strip with fixed ends has long waves even when every free vertex has just two neighbours.
 * @evidence contracts/development/testing.md#behavioral-verification Load the middle of the strip and check the equilibrium of every row, including the two next to the fixed ends.
 * @evidence contracts/development/testing.md#independent-expectations Unit edge springs contribute the two differences with adjacent rows. Screening supplies the squared grid spacing. The unit load makes the residual norm its own relative error.
 */
test("resolves a localized load along a finely sampled strip", (): void => {
  const n: number = 512;
  const h: number = 1 / (n + 1);
  const rows: Int32Array = Int32Array.from(
    { length: n },
    (_: unknown, i: number): number => i,
  );
  const degree: Int32Array = new Int32Array(n).fill(2);
  degree[0] = degree[n - 1] = 1;
  const adjacent: Int32Array = new Int32Array(2 * n);
  adjacent[0] = 1;
  for (let i: number = 1; i < n; ++i) {
    adjacent[2 * i] = i - 1;
    if (i + 1 < n) adjacent[2 * i + 1] = i + 1;
  }
  const solve: ReturnType<ReturnType<typeof prepareSkinPoisson>> =
    prepareSkinPoisson(
      rows,
      rows,
      degree,
      adjacent,
      new Float64Array(2 * n).fill(1),
      new Float64Array(n).fill(2 + h * h),
    )();
  const load: Float64Array = new Float64Array(3 * n);
  const displacement: Float64Array = new Float64Array(3 * n);
  load[3 * (n / 2)] = 1;
  solve(load, displacement);
  let square: number = 0;
  for (let i: number = 0; i < load.length; i += 3) {
    const x: number = displacement[i]!;
    const left: number = displacement[i - 3] ?? 0;
    const right: number = displacement[i + 3] ?? 0;
    const error: number = x - left + (x - right) + h * h * x - load[i]!;
    square += error * error;
  }
  const residual: number = Math.sqrt(square);
  assert.ok(residual <= 1e-3, `relative residual ${residual}`);
});
