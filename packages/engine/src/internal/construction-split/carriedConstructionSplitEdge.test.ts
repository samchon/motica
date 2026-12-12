import { readGeometryFailureReason } from "../geometry-result/readGeometryFailureReason";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { requireGeometryValue } from "../test/engine/geometry/requireGeometryValue";
import { carriedConstructionSplitEdge } from "./carriedConstructionSplitEdge";
import type { IAutoMovieConstructionSkinCut, IAutoMovieSolidSurface } from "@automovie/interface";


const plane: IAutoMovieSolidSurface = {
  name: "plane",
  orientation: 1,
  jet: (station: number, phase: number): ReturnType<IAutoMovieSolidSurface["jet"]> => ({
    success: true,
    value: {
      p: [station, phase, 0],
      u: [1, 0, 0],
      v: [0, 1, 0],
      uu: [0, 0, 0],
      uv: [0, 0, 0],
      vv: [0, 0, 0],
    },
  }),
};

const rail: IAutoMovieConstructionSkinCut.ICut["at"] = () => ({
  success: true,
  value: { station: 0, first: 0, second: 0 },
});

describe("carriedConstructionSplitEdge", () => {
  test("inverts forward and reversed rail phases at and between columns", () => {
    const turn: number = 2 * Math.PI;
    for (const phases of [[0, 1.2, 3, 4.4], [0, -1.5, -3.1, -4.6]]) {
      const result = carriedConstructionSplitEdge(plane, 10, plane, rail, phases);
      if (!result.success) assert.fail(readGeometryFailureReason(result));
      const edge = result.value;
      phases.forEach((phase: number, index: number): void => {
        const clock: number = index * turn / 4;
        assert.ok(Math.abs(requireGeometryValue(edge.rail(clock)).v - phase) <= 1e-9);
        assert.ok(Math.abs(edge.clock(phase) - clock) <= 1e-9);
        const between: number = clock + turn / 8;
        const carried: number = requireGeometryValue(edge.rail(between)).v;
        for (const lap of [-2, 0, 1])
          assert.ok(Math.abs(edge.clock(carried + lap * turn) - between) <= 1e-9);
      });
      assert.ok(Math.abs(edge.clock(phases[0]! + turn)) <= 1e-9);
    }
  });

  test("refuses a rail that does not advance with the clock", () => {
    const result = carriedConstructionSplitEdge(plane, 10, plane, rail, [0, 0, 0, 0]);
    if (result.success) assert.fail("collapsed phase accepted");
    assert.match(readGeometryFailureReason(result), /does not advance with its clock/);
  });
});
