import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { requireGeometryValue } from "../test/engine/geometry/requireGeometryValue";
import type { IAutoMovieSolidCycle, IAutoMovieSolidSurface } from "@automovie/interface";


import type { IConstructionSplitBoundary } from "./IConstructionSplitBoundary";
import { readSplitBandCycle } from "./readSplitBandCycle";

describe("readSplitBandCycle", () => {
  const surface: IAutoMovieSolidSurface = {
    name: "host",
    orientation: 1,
    jet: (): ReturnType<IAutoMovieSolidSurface["jet"]> => ({ success: true, value: { p: [0, 0, 0], u: [1, 0, 0], v: [0, 1, 0], uu: [0, 0, 0], uv: [0, 0, 0], vv: [0, 0, 0] } }),
  };
  const cut: IConstructionSplitBoundary = { surface, normal: [1, 0, 0], out: 1, at: (phase: number) => ({ success: true, value: 10 + phase }) };
  // The band's start: three segments, the first on host face 0, the others on band face 4.
  const cycle: IAutoMovieSolidCycle.ICycle = {
    kind: "start",
    vertices: [0, 1, 2],
    chart: [
      [0, 0],
      [0, 1],
      [0, 2],
    ],
    neighbours: [
      { face: 0, from: [0, 0], to: [0, 2] },
      { face: 4, from: [5, 3], to: [5, 7] },
      { face: 4, from: [5, 7], to: [5, 9] },
    ],
  };
  const read: IAutoMovieSolidCycle.ICycle = readSplitBandCycle(cycle, 0, cut);

  test("keeps the cycle and counts its chart points", () => {
    assert.equal(read.kind, "start");
    assert.equal(read.chart, cycle.chart);
    assert.equal(read.exact?.count, 3);
  });

  test("maps a point on a host segment back to the parent cut at the neighbour's phase", () => {
    // Halfway along the first segment is host phase 1, where the cut stands at 11.
    assert.deepEqual(requireGeometryValue(read.exact!.across(0, 0.5)), { u: 11, v: 1 });
  });

  test("maps a point on another face's segment to that face's seam at station zero", () => {
    assert.deepEqual(requireGeometryValue(read.exact!.across(0, 1.5)), { u: 0, v: 5 });
  });
});
