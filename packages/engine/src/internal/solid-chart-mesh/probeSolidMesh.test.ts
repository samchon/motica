import { readGeometryFailureReason } from "../geometry-result/readGeometryFailureReason";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  AutoMovieVector2Tuple,
  IAutoMovieSolidMeshConstraints,
  IAutoMovieSolidMeshIncidence,
} from "@automovie/interface";


import { probeSolidMesh } from "./probeSolidMesh";

describe("probeSolidMesh", () => {
  test("finds an interior mesh probe when one edge corridor is a single ULP wide", () => {
    const upper: number = 1 + 2 ** -52;
    const walk: IAutoMovieSolidMeshIncidence.IWalk = {
      vertices: [0, 1, 2, 3], lifts: [0, 0, 0, 0], winding: 0,
    };
    for (const sliver of [false, true]) {
      const vertices = new Map<number, AutoMovieVector2Tuple>([
        [0, [0, 1]], [1, [1, 1]], [2, [1, 2]], [3, [0, 2]],
      ]);
      const edges: IAutoMovieSolidMeshConstraints.ISegment[] = [
        { a: 0, b: 1, turn: 0 },
        { a: 1, b: 2, turn: 0 },
        { a: 2, b: 3, turn: 0 },
        { a: 3, b: 0, turn: 0 },
      ];
      if (sliver) {
        vertices.set(4, [0.25, upper]);
        vertices.set(5, [0.75, upper]);
        edges.push({ a: 4, b: 5, turn: 0 });
      }
      const probe = probeSolidMesh(vertices, edges, walk, undefined);
      if (!probe.success) assert.fail(readGeometryFailureReason(probe));
      const [x, y] = probe.value;
      assert.ok(x > 0 && x < 1 && y > 1 && y < 2);
      if (sliver && x >= 0.25 && x <= 0.75) assert.ok(y > upper);
    }
  });

  test("ignores a 1-ULP periodic neighbor edge whose lifted endpoints collapse in binary64", () => {
    const period: number = 2 * Math.PI;
    // Two vertices 1 ULP apart near pi whose +2pi periodic images round to the same binary64 number.
    const yA: number = Math.PI;
    const yB: number = (period * 208) / 416;
    assert.notEqual(yA, yB);
    assert.equal(yA + period, yB + period);
    const vertices = new Map<number, AutoMovieVector2Tuple>([
      [0, [0, 0]],
      [1, [1, 0]],
      [2, [1, 1]],
      [3, [0, 1]],
      [4, [0.5, yA]],
      [5, [0.5, yB]],
    ]);
    const edges: IAutoMovieSolidMeshConstraints.ISegment[] = [
      { a: 0, b: 1, turn: 0 },
      { a: 1, b: 2, turn: 0 },
      { a: 2, b: 3, turn: 0 },
      { a: 3, b: 0, turn: 0 },
      { a: 4, b: 5, turn: 0 },
    ];
    const walk: IAutoMovieSolidMeshIncidence.IWalk = {
      vertices: [0, 1, 2, 3],
      lifts: [0, 0, 0, 0],
      winding: 0,
    };
    const probe = probeSolidMesh(vertices, edges, walk, period);
    if (!probe.success) assert.fail(readGeometryFailureReason(probe));
    const [x, y] = probe.value;
    assert.ok(Number.isFinite(x) && Number.isFinite(y));
    assert.ok(x > 0 && x < 1 && y > 0 && y < 1);
  });
});
