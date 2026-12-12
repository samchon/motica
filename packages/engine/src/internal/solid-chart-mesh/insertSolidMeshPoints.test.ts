import { readGeometryRefusal } from "../test/engine/geometry/readGeometryRefusal";
import { readGeometryFailureReason } from "../geometry-result/readGeometryFailureReason";
import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  AutoMovieVector2Tuple,
  IAutoMovieResult,
  IAutoMovieSolidMeshPlan,
  IAutoMovieGeometryError,
} from "@automovie/interface";


import { insertSolidMeshPoints } from "./insertSolidMeshPoints";
import { orientSolidChart } from "./orientSolidChart";

type Triangle = IAutoMovieSolidMeshPlan.ITriangle;

describe("insertSolidMeshPoints", () => {
  // A square split along its diagonal 0-2, counterclockwise, and one candidate vertex 4.
  function chart(point: AutoMovieVector2Tuple): ReadonlyMap<number, AutoMovieVector2Tuple> {
    return new Map<number, AutoMovieVector2Tuple>([
      [0, [0, 0]],
      [1, [4, 0]],
      [2, [4, 4]],
      [3, [0, 4]],
      [4, point],
    ]);
  }
  const halves: Triangle[] = [
    { vertices: [0, 1, 2], lifts: [0, 0, 0] },
    { vertices: [0, 2, 3], lifts: [0, 0, 0] },
  ];
  const around: Triangle[] = [
    { vertices: [4, 0, 1], lifts: [0, 0, 0] },
    { vertices: [4, 1, 2], lifts: [0, 0, 0] },
    { vertices: [4, 2, 3], lifts: [0, 0, 0] },
    { vertices: [4, 3, 0], lifts: [0, 0, 0] },
  ];
  const keepAll = (): boolean => true;

  function reasonOf(result: IAutoMovieResult<unknown, IAutoMovieGeometryError>): string {
    assert.ok(result.success === false);
    return readGeometryFailureReason(result);
  }

  test("refuses a period that is not positive", () => {
    for (const period of [0, -2])
      assert.deepEqual(readGeometryRefusal(insertSolidMeshPoints(chart([3, 1]), [], halves, keepAll, period)), "interior insertion needs a positive period");
  });

  test("returns a copy of the triangles when no vertex is to be inserted", () => {
    const result = insertSolidMeshPoints(chart([3, 1]), [], halves, (): boolean => false);
    assert.deepEqual(result, { success: true, value: halves });
    assert.ok(result.success && result.value[0] !== halves[0] && result.value[0]!.vertices !== halves[0]!.vertices);
  });

  test("skips a vertex a constraint names", () => {
    const result = insertSolidMeshPoints(chart([3, 1]), [{ a: 4, b: 0, turn: 0 }], halves, keepAll);
    assert.deepEqual(result, { success: true, value: halves });
  });

  test("splits the triangle holding a strict interior point and widens to its cavity", () => {
    assert.deepEqual(insertSolidMeshPoints(chart([3, 1]), [], halves, keepAll), {
      success: true,
      value: around,
    });
  });

  test("joins a point on an unconstrained diagonal to the four corners", () => {
    assert.deepEqual(insertSolidMeshPoints(chart([2, 2]), [], halves, keepAll), {
      success: true,
      value: around,
    });
  });

  test("passes the point to keeps by its chart coordinates", () => {
    const seen: [number, number][] = [];
    insertSolidMeshPoints(chart([3, 1]), [], halves, (u: number, v: number): boolean => {
      seen.push([u, v]);
      return false;
    });
    assert.deepEqual(seen, [[3, 1]]);
  });

  test("refuses a point outside every triangle", () => {
    assert.ok(
      reasonOf(insertSolidMeshPoints(chart([10, 10]), [], halves, keepAll)).startsWith(
        "kept interior point has no unique manifold containing population; diagnostic=",
      ),
    );
  });

  test("refuses a point on an unshared boundary", () => {
    assert.ok(
      reasonOf(insertSolidMeshPoints(chart([2, 0]), [], halves, keepAll)).startsWith(
        "interior point hits an unshared boundary without an authoritative subdivision; diagnostic=",
      ),
    );
  });

  test("refuses a point on a source-edge diagonal", () => {
    assert.ok(
      reasonOf(insertSolidMeshPoints(chart([2, 2]), [{ a: 0, b: 2, turn: 0 }], halves, keepAll)).startsWith(
        "interior point needs an authoritative source-edge subdivision; diagnostic=",
      ),
    );
  });

  test("refuses a point coinciding with an existing vertex", () => {
    assert.ok(
      reasonOf(insertSolidMeshPoints(chart([4, 0]), [], halves, keepAll)).startsWith(
        "interior point coincides with another authoritative vertex; diagnostic=",
      ),
    );
  });

  // Replaces legacy test_engine_geometry_solid_mesh_insert_collinear (#4818).
  test("inserts grid points that round off an existing diagonal onto alternating sides without collinear triangles", () => {
    const a: AutoMovieVector2Tuple = [20.916666666666668, 2.7791011935602015];
    const b: AutoMovieVector2Tuple = [22.15, 2.5374402202071407];
    const onLine: AutoMovieVector2Tuple[] = [
      [21.225, 2.7186859502219365],
      [21.533333333333335, 2.6582707068836706],
      [21.84166666666667, 2.5978554635454056],
    ];
    const vertices: Map<number, Readonly<AutoMovieVector2Tuple>> = new Map([
      [0, a],
      [1, b],
      [2, [22.15, 2.9]],
      [3, [20.916666666666668, 2.4]],
      ...onLine.map(
        (point: AutoMovieVector2Tuple, k: number): [number, AutoMovieVector2Tuple] => [
          4 + k,
          point,
        ],
      ),
    ]);
    assert.deepEqual(
      onLine.map((point: AutoMovieVector2Tuple): number => orientSolidChart(a, b, point)),
      [1, -1, 1],
    );
    const triangles: Triangle[] = [
      { vertices: [0, 1, 2], lifts: [0, 0, 0] },
      { vertices: [1, 0, 3], lifts: [0, 0, 0] },
    ];
    const area = (triangle: Triangle): number => {
      const [p, q, r] = triangle.vertices.map(
        (id: number): Readonly<AutoMovieVector2Tuple> => vertices.get(id)!,
      ) as [AutoMovieVector2Tuple, AutoMovieVector2Tuple, AutoMovieVector2Tuple];
      return ((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])) / 2;
    };
    const inserted: IAutoMovieResult<Triangle[], IAutoMovieGeometryError, null> = insertSolidMeshPoints(
      vertices,
      [],
      triangles,
      keepAll,
    );
    assert.ok(inserted.success, inserted.success ? "" : readGeometryFailureReason(inserted));
    if (!inserted.success) return;
    assert.equal(inserted.value.length, 8);
    assert.ok(
      nclose(
        inserted.value.reduce((sum: number, triangle: Triangle): number => sum + area(triangle), 0),
        triangles.reduce((sum: number, triangle: Triangle): number => sum + area(triangle), 0),
      ),
    );
    const line: Set<number> = new Set([0, 1, 4, 5, 6]);
    assert.ok(
      inserted.value.every(
        (triangle: Triangle): boolean =>
          !triangle.vertices.every((id: number): boolean => line.has(id)),
      ),
    );
    assert.ok(
      inserted.value.every(
        (triangle: Triangle): boolean =>
          !(triangle.vertices.includes(0) && triangle.vertices.includes(1)),
      ),
    );
  });
});
