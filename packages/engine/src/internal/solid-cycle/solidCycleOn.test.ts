import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { requireGeometryValue } from "../test/engine/geometry/requireGeometryValue";
import { solidCycleOn } from "./solidCycleOn";

describe("solidCycleOn", () => {
  const curve: Parameters<typeof solidCycleOn>[0] = (v: number) => ({ success: true, value: 2 * v });
  test("holds only when both stored vertices lie exactly on the curve", () => {
    assert.equal(requireGeometryValue(solidCycleOn(curve, [2, 1], [4, 2])), true);
    assert.equal(requireGeometryValue(solidCycleOn(curve, [2, 1], [4.5, 2])), false);
    assert.equal(requireGeometryValue(solidCycleOn(curve, [2 + Number.EPSILON * 2, 1], [4, 2])), false);
  });
});
