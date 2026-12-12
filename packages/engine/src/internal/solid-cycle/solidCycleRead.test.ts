import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { requireGeometryValue } from "../test/engine/geometry/requireGeometryValue";
import { solidCycleRead } from "./solidCycleRead";

const square: [number, number][] = [[1, 1], [2, 1], [2, 2], [1, 2]];
const winding: [number, number][] = [[1, 0], [1, 2], [1, 4]];

describe("solidCycleRead", () => {
  test("a hole keeps its outside and an island its inside", () => {
    assert.equal(requireGeometryValue(solidCycleRead({ kind: "hole", chart: square }, 1.5, 1.5, undefined)), false);
    assert.equal(requireGeometryValue(solidCycleRead({ kind: "hole", chart: square }, 3, 1.5, undefined)), true);
    assert.equal(requireGeometryValue(solidCycleRead({ kind: "island", chart: square }, 1.5, 1.5, undefined)), true);
    assert.equal(requireGeometryValue(solidCycleRead({ kind: "island", chart: square }, 1.5, 3, undefined)), false);
  });

  test("reads a periodic hole at the image of the point within its span", () => {
    assert.equal(requireGeometryValue(solidCycleRead({ kind: "island", chart: square }, 1.5, 1.5 + 6, 6)), true);
    assert.equal(requireGeometryValue(solidCycleRead({ kind: "island", chart: square }, 1.5, 1.5 - 12, 6)), true);
    assert.equal(requireGeometryValue(solidCycleRead({ kind: "island", chart: square }, 1.5, 4, 6)), false);
  });

  test("a start cycle keeps the stations above its winding line, an end cycle those below", () => {
    for (const v of [1, 3, 5, -1, 7]) {
      assert.equal(requireGeometryValue(solidCycleRead({ kind: "start", chart: winding }, 2, v, 6)), true);
      assert.equal(requireGeometryValue(solidCycleRead({ kind: "start", chart: winding }, 0.5, v, 6)), false);
      assert.equal(requireGeometryValue(solidCycleRead({ kind: "end", chart: winding }, 0.5, v, 6)), true);
      assert.equal(requireGeometryValue(solidCycleRead({ kind: "end", chart: winding }, 2, v, 6)), false);
    }
  });

  test("places a winding crossing on the exact curve where the chord samples it", () => {
    // The chord from (1, 0) to (3, 2) stands off the curve u = 1 + v^2 / 2 between its ends.
    const along: NonNullable<Parameters<typeof solidCycleRead>[0]["along"]> =
      (v: number) => ({ success: true, value: 1 + (v * v) / 2 });
    const chart: [number, number][] = [[1, 0], [3, 2], [9, 4]];
    // At v = 1 the curve is at 1.5 and the chord at 2.
    assert.equal(requireGeometryValue(solidCycleRead({ kind: "start", chart, along }, 1.75, 1, 6)), true);
    assert.equal(requireGeometryValue(solidCycleRead({ kind: "start", chart }, 1.75, 1, 6)), false);
  });
});
