import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { requireRecoveryValue } from "../test/requireRecoveryValue";
import { fitRecoveryHomography } from "./fitRecoveryHomography";

describe("fitRecoveryHomography", (): void => {
  test("recovers the independent affine holdout and its reverse transfer", (): void => {
    const result = requireRecoveryValue(fitRecoveryHomography(
      [[0, 0], [2, 0], [0, 2], [2, 2], [1, 0.5]],
      [[1, -2], [5, -2], [1, 4], [5, 4], [3, -0.5]],
      1e-8,
      96,
    ));
    // The fitted chart is x' = 2x + 1 and y' = 3y - 2, independent of scale.
    assertTransfer(result.matrix, 5, 1, 11, 1);
    assertTransfer(result.inverse, 11, 1, 5, 1);
    assert.ok(result.designSingularRatio >= 1e-8);
  });

  test("refuses a missing match and a rank-degenerate collinear design", (): void => {
    const missing = fitRecoveryHomography([[0, 0], [1, 0], [0, 1], [1, 1]], [], 1e-8, 96);
    assert.ok(!missing.success);
    assert.equal(missing.value, null);
    assert.match(missing.errors[0]!.reason, /at least four paired points/u);
    const line: readonly (readonly [number, number])[] = [[0, 0], [1, 0], [2, 0], [3, 0]];
    const degenerate = fitRecoveryHomography(line, line, 1e-8, 96);
    assert.ok(!degenerate.success);
    assert.equal(degenerate.value, null);
    assert.match(degenerate.errors[0]!.reason, /rank-degenerate design/u);
  });

  test("recovers a pixel translation and refuses a three-point design", (): void => {
    const first: [number, number][] = [[0, 0], [100, 0], [100, 100], [0, 100]];
    const second: [number, number][] = first.map((point: [number, number]): [number, number] => [point[0] + 5, point[1] + 3]);
    const fitted = requireRecoveryValue(fitRecoveryHomography(first, second, 1e-8, 64));
    const m: number[] = fitted.matrix;
    const close = (value: number, expected: number): boolean => Math.abs(value - expected) <= 1e-9;
    assert.ok(close(Math.abs(m[0]!), 1 / Math.sqrt(37)), "unit Frobenius scale");
    assert.ok(
      close(m[4]! / m[0]!, 1) && close(m[8]! / m[0]!, 1) && close(m[2]! / m[0]!, 5) && close(m[5]! / m[0]!, 3) &&
        close(m[1]!, 0) && close(m[3]!, 0) && close(m[6]!, 0) && close(m[7]!, 0),
      "the matrix is the translation up to scale",
    );
    const v: number[] = fitted.inverse;
    assert.ok(close(v[2]! / v[0]!, -5) && close(v[5]! / v[0]!, -3) && close(v[0]! * m[0]!, 1), "the inverse undoes the shift");
    const missing = fitRecoveryHomography(first.slice(0, 3), second.slice(0, 3), 1e-8, 64);
    assert.ok(!missing.success);
    assert.equal(missing.value, null);
    assert.match(missing.errors[0]!.reason, /at least four paired points required/u);
  });
});

function assertTransfer(matrix: readonly number[], x: number, y: number, u: number, v: number): void {
  const z: number = matrix[6]! * x + matrix[7]! * y + matrix[8]!;
  assert.ok(Math.abs((matrix[0]! * x + matrix[1]! * y + matrix[2]!) / z - u) <= 1e-10);
  assert.ok(Math.abs((matrix[3]! * x + matrix[4]! * y + matrix[5]!) / z - v) <= 1e-10);
}
