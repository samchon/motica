import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { requireGeometryValue } from "../test/engine/geometry/requireGeometryValue";
import type { IAutoMovieSolidCycle } from "@automovie/interface";

import { solidClipLost } from "./solidClipLost";

function hole(chart: [number, number][]): IAutoMovieSolidCycle.ICycle {
  return { kind: "hole", vertices: chart.map((_: [number, number], k: number): number => k), chart, neighbours: [] };
}

const SQUARE: IAutoMovieSolidCycle.ICycle = hole([[1, 1], [2, 1], [2, 2], [1, 2]]);

describe("solidClipLost", (): void => {
  test("a candidate removing the same region loses nothing", (): void => {
    assert.equal(requireGeometryValue(solidClipLost(SQUARE, SQUARE, undefined)), 0);
    // A larger hole removes every probe the square removes.
    assert.equal(requireGeometryValue(solidClipLost(SQUARE, hole([[0, 0], [3, 0], [3, 3], [0, 3]]), undefined)), 0);
  });

  test("a candidate keeping the removed side counts one probe per segment", (): void => {
    assert.equal(requireGeometryValue(solidClipLost(SQUARE, hole([[10, 10], [10.5, 10], [10.5, 10.5], [10, 10.5]]), undefined)), 4);
  });

  test("a candidate removing part of the region keeps the other probes", (): void => {
    // The strip [1, 1.4] x [1, 2] removes only the probe beside the left
    // side, at u = 1.25; the other probes sit at u = 1.5 and 1.75.
    assert.equal(requireGeometryValue(solidClipLost(SQUARE, hole([[1, 1], [1.4, 1], [1.4, 2], [1, 2]]), undefined)), 3);
  });

  test("degenerate segments carry no probe", (): void => {
    const doubled: IAutoMovieSolidCycle.ICycle = hole([[1, 1], [2, 1], [2, 1], [2, 2], [1, 2]]);
    assert.equal(requireGeometryValue(solidClipLost(doubled, hole([[10, 10], [10.5, 10], [10.5, 10.5], [10, 10.5]]), undefined)), 4);
  });
});
