import { readGeometryFailureReason } from "../../geometry-result/readGeometryFailureReason";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { chain } from "./chain";

const E: number = Math.SQRT2 - 1;

describe("chain", () => {
  test("refuses a four-quarter source, which declares no touch offset or split", () => {
    const out = chain({ extents: [1, 1, 1, 1], shoulders: [E, E, E, E] });
    assert.equal(out.success, false);
    if (!out.success) assert.match(readGeometryFailureReason(out), /four-quarter section/);
  });

  test("prepares an admitted numeric chain of a touch-offset source", () => {
    const out = chain({
      extents: [1, 1, 1, 1],
      shoulders: [E, E, E, E],
      touch: [0, 0, 0, 0],
    });
    assert.ok(out.success);
    if (out.success) assert.equal(out.value.fault, null);
  });

  test("passes on a refusal of the split layout", () => {
    const out = chain({
      extents: [1, 1, 1, 1],
      shoulders: [E, E, E, E],
      splits: [[1, 1, 1, 1], [1, 1, 1, 1], [1, 1, 1, 1], [1, 1, 1, 1]],
      pieces: [[], [], [], []],
    });
    assert.equal(out.success, false);
  });
});
