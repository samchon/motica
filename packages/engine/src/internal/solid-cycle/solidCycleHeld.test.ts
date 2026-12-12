import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { requireGeometryValue } from "../test/engine/geometry/requireGeometryValue";
import type { IAutoMovieSolidCycle } from "@automovie/interface";

import { solidCycleHeld } from "./solidCycleHeld";
import { solidCycleRead } from "./solidCycleRead";

const chart: [number, number][] = [[0, 0], [2, 0], [2, 2], [0, 2]];
function exact(kept: boolean): IAutoMovieSolidCycle.IExact {
  return {
    count: 4,
    kept: () => ({ success: true, value: kept }),
    across: () => ({ success: true, value: { u: 0, v: 0 } }),
  };
}

describe("solidCycleHeld", () => {
  test("reads the chords when no exact boundary decides", () => {
    for (const [u, v] of [[1, 1], [3, 1], [1, 0.1]] as [number, number][])
      assert.equal(requireGeometryValue(solidCycleHeld({ kind: "hole", chart }, u, v, undefined)), requireGeometryValue(solidCycleRead({ kind: "hole", chart }, u, v, undefined)));
  });

  test("lets a whole exact boundary's own side test decide", () => {
    assert.equal(requireGeometryValue(solidCycleHeld({ kind: "hole", chart, exact: exact(true) }, 1, 1, undefined)), true);
    assert.equal(requireGeometryValue(solidCycleHeld({ kind: "hole", chart, exact: exact(false) }, 3, 1, undefined)), false);
  });

  test("flips the chord reading in the sliver between a chord and its curve", () => {
    // (1, 0.1) is inside the hole by its chords, on the left of the bottom chord.
    const sliver = (kept: boolean): (IAutoMovieSolidCycle.IExactSegment | null)[] => [{ exact: exact(kept), sense: 1 }, null, null, null];
    assert.equal(requireGeometryValue(solidCycleHeld({ kind: "hole", chart, segments: sliver(true) }, 1, 0.1, undefined)), true);
    assert.equal(requireGeometryValue(solidCycleHeld({ kind: "hole", chart, segments: sliver(false) }, 1, 0.1, undefined)), false);
  });

  test("keeps the chord reading beside a chord without an exact segment", () => {
    assert.equal(requireGeometryValue(solidCycleHeld({ kind: "hole", chart, segments: [null, null, null, null] }, 1, 0.1, undefined)), false);
  });
});
