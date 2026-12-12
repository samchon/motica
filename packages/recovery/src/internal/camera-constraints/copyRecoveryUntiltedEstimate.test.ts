import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieRecoveryUntiltedEstimate } from "@automovie/interface";

import { copyRecoveryUntiltedEstimate } from "./copyRecoveryUntiltedEstimate";
import { requireRecoveryValue } from "../test/requireRecoveryValue";

describe("copyRecoveryUntiltedEstimate", (): void => {
  const estimate: IAutoMovieRecoveryUntiltedEstimate = { width: 2, rowCount: 4, selected: [1, 3], multipliers: [0.5, 0] };

  test("copies admitted sparse estimates under exact work charges", (): void => {
    const charged: number[] = [];
    function charge(work: number): undefined {
      charged.push(work);
    }
    assert.equal(requireRecoveryValue(copyRecoveryUntiltedEstimate(null, 2, 4, charge)), null, "no estimate");
    const copy: IAutoMovieRecoveryUntiltedEstimate | null = requireRecoveryValue(copyRecoveryUntiltedEstimate(estimate, 2, 4, charge));
    assert.deepEqual(copy, estimate, "an equal copy");
    assert.notEqual(copy?.selected, estimate.selected, "a new selection array");
    assert.deepEqual(charged, [64, 192], "the charges");
  });

  test("refuses an unordered selection, a negative multiplier and a changed width", (): void => {
    for (const [name, wrong, width] of [
      ["out of order", { ...estimate, selected: [3, 1] }, 2],
      ["a negative multiplier", { ...estimate, multipliers: [0.5, -1] }, 2],
      ["a changed width", estimate, 3],
    ] as const)
      assert.throws(() => copyRecoveryUntiltedEstimate(wrong, width, 4, (): undefined => undefined), name);
  });
});
