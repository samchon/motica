import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { readMissingGeometryRefusal } from "../test/engine/geometry/readMissingGeometryRefusal";
import type { IAutoMovieSolidMeshPlan } from "@automovie/interface";


import type { IInsertSolidMeshPointsHit } from "./IInsertSolidMeshPointsHit";
import { insertSolidMeshPointsSide } from "./insertSolidMeshPointsSide";

describe("insertSolidMeshPointsSide", () => {
  const triangle: IAutoMovieSolidMeshPlan.ITriangle = { vertices: [4, 5, 6], lifts: [1, 1, 2] };
  // The point sits one period below the triangle's stored cover.
  const hit: IInsertSolidMeshPointsHit = {
    index: 0,
    lift: 1,
    signs: [1, 1, 1],
    chart: [
      [0, 0],
      [2, 0],
      [0, 1],
    ],
  };

  test("fans the point to side k with lifts relative to the point's sheet", () => {
    assert.deepEqual(insertSolidMeshPointsSide(triangle, hit, 1, 9, [0.5, 0.25], undefined, false), {
      success: true,
      value: { vertices: [9, 5, 6], lifts: [0, 0, 1] },
    });
    assert.deepEqual(insertSolidMeshPointsSide(triangle, hit, 2, 9, [0.5, 0.25], undefined, false), {
      success: true,
      value: { vertices: [9, 6, 4], lifts: [0, 1, 0] },
    });
  });

  test("admits a span below half the period", () => {
    assert.equal(insertSolidMeshPointsSide(triangle, hit, 1, 9, [0.5, 0.25], 4, true).success, true);
  });

  test("refuses a span over half the period, or of exactly half when indexed", () => {
    const reason: string = "interior split triangle spans half a period in its output cover";
    assert.equal(
      readMissingGeometryRefusal(insertSolidMeshPointsSide(triangle, hit, 1, 9, [0.5, 0.25], 1.5, false)),
      reason,
    );
    assert.equal(insertSolidMeshPointsSide(triangle, hit, 1, 9, [0.5, 0.25], 2, false).success, true);
    assert.equal(
      readMissingGeometryRefusal(insertSolidMeshPointsSide(triangle, hit, 1, 9, [0.5, 0.25], 2, true)),
      reason,
    );
  });
});
