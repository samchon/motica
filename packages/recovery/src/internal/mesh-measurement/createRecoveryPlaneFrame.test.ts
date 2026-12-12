import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { requireRecoveryValue } from "../test/requireRecoveryValue";
import { createRecoveryPlaneFrame } from "./createRecoveryPlaneFrame";

describe("createRecoveryPlaneFrame", (): void => {
  test("creates a right-handed normalized plane from a tilted reference", (): void => {
    assert.deepEqual(
      requireRecoveryValue(createRecoveryPlaneFrame([5, 7, 11], [0, 0, 4], [0, 2, 6])),
      { origin: [5, 7, 11], n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] },
    );
  });

  test("takes v from the reference's in-plane part and u as v x n", (): void => {
    // The reference [1, 0, 1] keeps [1, 0, 0] in the plane z = const, and [1, 0, 0] x [0, 0, 1] = [0, -1, 0].
    assert.deepEqual(
      requireRecoveryValue(createRecoveryPlaneFrame([1, 2, 3], [0, 0, 2], [1, 0, 1])),
      { origin: [1, 2, 3], n: [0, 0, 1], u: [0, -1, 0], v: [1, 0, 0] },
    );
  });

  test("refuses a zero normal and a reference parallel to the normal", (): void => {
    const cases = [
      [createRecoveryPlaneFrame([0, 0, 0], [0, 0, 0], [0, 1, 0]), /Cutting plane normal is zero/u],
      [createRecoveryPlaneFrame([0, 0, 0], [0, 0, 1], [0, 0, -2]), /Plane reference is parallel to its normal/u],
      [createRecoveryPlaneFrame([0, 0, 0], [0, 0, 1], [0, 0, 3]), /Plane reference is parallel to its normal/u],
    ] as const;
    for (const [refused, diagnostic] of cases) {
      assert.equal(refused.success, false);
      assert.match(refused.errors[0]!.reason, diagnostic);
      assert.equal(refused.value, null);
    }
  });
});
