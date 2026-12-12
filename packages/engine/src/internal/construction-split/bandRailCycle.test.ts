import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { requireGeometryValue } from "../test/engine/geometry/requireGeometryValue";
import type { ISplitRailVertices } from "./prepareSplitRailVertices";
import type { IAutoMovieConstructionBandEdge, IAutoMovieLoftChain, IAutoMovieSolidSurface } from "@automovie/interface";


import type { IConstructionSplitRealizeChildRailPublication } from "./IConstructionSplitRealizeChildRailPublication";
import { bandRailCycle } from "./bandRailCycle";

describe("bandRailCycle", () => {
  const surface: IAutoMovieSolidSurface = {
    name: "child",
    orientation: 1,
    jet: (): ReturnType<IAutoMovieSolidSurface["jet"]> => ({
      success: true,
      value: {
        p: [0, 0, 0],
        u: [1, 0, 0],
        v: [0, 1, 0],
        uu: [0, 0, 0],
        uv: [0, 0, 0],
        vv: [0, 0, 0],
      },
    }),
  };
  const turn: number = 2 * Math.PI;
  // A rail at station 10 + ψ over three child phases.
  const child = (phases: number[], edge?: IAutoMovieConstructionBandEdge): IConstructionSplitRealizeChildRailPublication => ({
    index: 7,
    kind: "end",
    rail: { station: 10, at: (psi: number) => ({ success: true, value: 10 + psi }) },
    band: { childPhases: phases, length: 40, chain: { name: "band" } as IAutoMovieLoftChain },
    face: surface,
    edge,
  });
  const clock = (k: number): number => (turn * k) / 3;
  const forward: ISplitRailVertices = {
    indices: [3, 4, 5],
    chart: [[10, 0], [12, 2], [14, 4]],
    closing: [10 + turn, turn],
  };
  const backward: ISplitRailVertices = {
    indices: [3, 4, 5],
    chart: [[14, 4], [12, 2], [10, 0]],
    closing: [14 - turn, 4 - turn],
  };

  test("charts every vertex at the band's length and the shared clock", () => {
    const cycle = bandRailCycle(child([0, 2, 4]), forward, 3, clock);
    assert.equal(cycle.kind, "end");
    assert.deepEqual(cycle.vertices, [3, 4, 5]);
    assert.deepEqual(cycle.chart, [
      [40, 0],
      [40, turn / 3],
      [40, (2 * turn) / 3],
    ]);
  });

  test("neighbours the child face phase to phase and wraps one turn along the phases", () => {
    const rising = bandRailCycle(child([0, 2, 4]), forward, 3, clock);
    assert.deepEqual(
      rising.neighbours.map((n) => [n.face, n.from, n.to]),
      [
        [7, [10, 0], [12, 2]],
        [7, [12, 2], [14, 4]],
        [7, [14, 4], [10 + turn, turn]],
      ],
    );
    const falling = bandRailCycle(child([4, 2, 0]), backward, 3, clock);
    assert.deepEqual(falling.neighbours[2]!.to, [14 - turn, 4 - turn]);
  });

  test("copies the vertices", () => {
    assert.notEqual(bandRailCycle(child([0, 2, 4]), forward, 3, clock).vertices, forward.indices);
  });

  test("carries the band side's exact map with a carried edge", () => {
    const edge: IAutoMovieConstructionBandEdge = {
      surface,
      rail: (c: number) => ({ success: true, value: { u: 5 + c, v: 2 * c } }),
      clock: (phase: number): number => phase / 2,
    };
    assert.equal(bandRailCycle(child([0, 2, 4]), forward, 3, clock).exact, undefined);
    const exact = bandRailCycle(child([0, 2, 4], edge), forward, 3, clock).exact;
    assert.equal(exact?.count, 3);
    assert.deepEqual(requireGeometryValue(exact!.across(99, 1.5)), { u: 6.5, v: 3 });
  });
});
