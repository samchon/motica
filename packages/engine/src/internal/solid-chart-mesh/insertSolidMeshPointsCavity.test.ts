import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { readMissingGeometryRefusal } from "../test/engine/geometry/readMissingGeometryRefusal";
import type {
  AutoMovieVector2Tuple,
  IAutoMovieSolidMeshPlan,
} from "@automovie/interface";


import { AutoMovieEngineSolidMeshConstraints } from "../../geometry/AutoMovieEngineSolidMeshConstraints";
import type { IInsertSolidMeshPointsHit } from "./IInsertSolidMeshPointsHit";
import { insertSolidMeshPointsCavity } from "./insertSolidMeshPointsCavity";

type Triangle = IAutoMovieSolidMeshPlan.ITriangle;

function hit(index: number, lift: number = 0): IInsertSolidMeshPointsHit {
  return { index, lift, signs: [1, 1, 1], chart: [] };
}

describe("insertSolidMeshPointsCavity", () => {
  // A square split along its diagonal 0-2, counterclockwise.
  const square: ReadonlyMap<number, AutoMovieVector2Tuple> = new Map<number, AutoMovieVector2Tuple>([
    [0, [0, 0]],
    [1, [4, 0]],
    [2, [4, 4]],
    [3, [0, 4]],
  ]);
  const halves: Triangle[] = [
    { vertices: [0, 1, 2], lifts: [0, 0, 0] },
    { vertices: [0, 2, 3], lifts: [0, 0, 0] },
  ];

  // A flat triangle 0-1-2 whose neighbour across 2-0 has a huge circumcircle's chord away from the point.
  const sliver: ReadonlyMap<number, AutoMovieVector2Tuple> = new Map<number, AutoMovieVector2Tuple>([
    [0, [0, 0]],
    [1, [10, 0]],
    [2, [5, 1]],
    [3, [-1, 8]],
  ]);
  const sliverTriangles: Triangle[] = [
    { vertices: [0, 1, 2], lifts: [0, 0, 0] },
    { vertices: [0, 2, 3], lifts: [0, 0, 0] },
  ];

  test("widens the cavity over a neighbour whose circumcircle holds the point", () => {
    const result = insertSolidMeshPointsCavity(square, halves, [hit(0)], new Set(), 4, [3, 1], undefined, false);
    assert.deepEqual(result, {
      success: true,
      value: [
        { vertices: [4, 0, 1], lifts: [0, 0, 0] },
        { vertices: [4, 1, 2], lifts: [0, 0, 0] },
        { vertices: [4, 2, 3], lifts: [0, 0, 0] },
        { vertices: [4, 3, 0], lifts: [0, 0, 0] },
      ],
    });
  });

  test("keeps a neighbour whose circumcircle misses the point", () => {
    const result = insertSolidMeshPointsCavity(sliver, sliverTriangles, [hit(0)], new Set(), 4, [5, 0.5], undefined, false);
    assert.deepEqual(result, {
      success: true,
      value: [
        sliverTriangles[1],
        { vertices: [4, 0, 1], lifts: [0, 0, 0] },
        { vertices: [4, 1, 2], lifts: [0, 0, 0] },
        { vertices: [4, 2, 0], lifts: [0, 0, 0] },
      ],
    });
  });

  test("does not cross a visible source constraint", () => {
    const constraints: Set<string> = new Set([AutoMovieEngineSolidMeshConstraints.turnKey(0, 2, 0)]);
    const result = insertSolidMeshPointsCavity(square, halves, [hit(0)], constraints, 4, [3, 1], undefined, false);
    assert.deepEqual(result, {
      success: true,
      value: [
        halves[1],
        { vertices: [4, 0, 1], lifts: [0, 0, 0] },
        { vertices: [4, 1, 2], lifts: [0, 0, 0] },
        { vertices: [4, 2, 0], lifts: [0, 0, 0] },
      ],
    });
  });

  test("covers both triangles of a point on their shared diagonal", () => {
    const result = insertSolidMeshPointsCavity(square, halves, [hit(0), hit(1)], new Set(), 4, [2, 2], undefined, false);
    assert.deepEqual(result, {
      success: true,
      value: [
        { vertices: [4, 0, 1], lifts: [0, 0, 0] },
        { vertices: [4, 1, 2], lifts: [0, 0, 0] },
        { vertices: [4, 2, 3], lifts: [0, 0, 0] },
        { vertices: [4, 3, 0], lifts: [0, 0, 0] },
      ],
    });
  });

  test("yields no cavity where the point cannot see an unshared side", () => {
    // The point stands below the side 0-1 of triangle 0, which has no neighbour.
    const result = insertSolidMeshPointsCavity(square, halves, [hit(0)], new Set(), 4, [3, -1], undefined, false);
    assert.deepEqual(result, { success: true, value: null });
  });

  test("yields no cavity where the point cannot see a constrained side", () => {
    const constraints: Set<string> = new Set([AutoMovieEngineSolidMeshConstraints.turnKey(0, 1, 0)]);
    const result = insertSolidMeshPointsCavity(square, halves, [hit(0)], constraints, 4, [3, -1], undefined, false);
    assert.deepEqual(result, { success: true, value: null });
  });

  test("refuses a diagonal shared by three triangles", () => {
    const fan: Triangle[] = [...halves, { vertices: [0, 2, 4], lifts: [0, 0, 0] }];
    const result = insertSolidMeshPointsCavity(square, fan, [hit(0)], new Set(), 5, [3, 1], undefined, false);
    assert.equal(
      readMissingGeometryRefusal(result),
      "interior cavity needs manifold original diagonal incidence",
    );
  });

  test("refuses one triangle met in two point sheets", () => {
    const result = insertSolidMeshPointsCavity(square, halves, [hit(0, 0), hit(0, 1)], new Set(), 4, [3, 1], 8, false);
    assert.equal(
      readMissingGeometryRefusal(result),
      "interior cavity wraps into incompatible point sheets",
    );
  });

  test("refuses to erase an original source constraint", () => {
    const constraints: Set<string> = new Set([AutoMovieEngineSolidMeshConstraints.turnKey(0, 2, 0)]);
    const result = insertSolidMeshPointsCavity(square, halves, [hit(0), hit(1)], constraints, 4, [2, 2], undefined, false);
    assert.equal(
      readMissingGeometryRefusal(result),
      "interior cavity would erase an original source constraint",
    );
  });
});
