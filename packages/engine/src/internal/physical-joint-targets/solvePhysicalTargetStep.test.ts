import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { solvePhysicalTargetStep } from "./solvePhysicalTargetStep";

describe("solvePhysicalTargetStep", () => {
  it("shares the correction among free columns and ignores constant residuals", () => {
    // Two equal unit columns split the unit error; the minimum-norm step is -1/2 each.
    const solved = solvePhysicalTargetStep({
      columns: [[1, 0], [1, 0], [0, 0]],
      errors: [1, 100],
      coordinates: Array.from({ length: 3 }, () => ({ value: 0, minimum: -2, maximum: 2 })),
      damping: 0.001,
    });
    assert(solved.success);
    const [first, second, zero] = solved.value;
    close(first!, -0.5, 1e-5);
    close(second!, -0.5, 1e-5);
    assert.equal(zero, 0);
  });

  it("redirects either blocked correction to the free column", () => {
    for (const { error, minimum, maximum } of [
      { error: 1, minimum: 0, maximum: 2 },
      { error: -1, minimum: -2, maximum: 0 },
    ]) {
      const solved = solvePhysicalTargetStep({
        columns: [[1], [1]],
        errors: [error],
        coordinates: [
          { value: 0, minimum, maximum },
          { value: 0, minimum: -2, maximum: 2 },
        ],
        damping: 0.001,
      });
      assert(solved.success);
      const [blocked, free] = solved.value;
      assert.equal(blocked, 0);
      close(free!, -error, 1e-5);
    }
  });

  it("holds a fixed coordinate", () => {
    const solved = solvePhysicalTargetStep({
        columns: [[1]],
        errors: [1],
        coordinates: [{ value: 0, minimum: 0, maximum: 0 }],
        damping: 0.001,
    });
    assert(solved.success);
    assert.deepEqual(solved.value, [0]);
  });

  it("returns a finding when a column does not match the residual dimension", () => {
    const solved = solvePhysicalTargetStep({
      columns: [[1, 2]],
      errors: [1],
      coordinates: [{ value: 0, minimum: -1, maximum: 1 }],
      damping: 0.001,
    });
    assert(!solved.success);
    assert.equal(solved.value, null);
    assert.equal(solved.errors[0]!.domain, "physical-simulation");
    assert.equal(solved.errors[0]!.kind, "target");
  });
});

function close(actual: number, expected: number, tolerance: number): void {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} vs ${expected}`);
}
