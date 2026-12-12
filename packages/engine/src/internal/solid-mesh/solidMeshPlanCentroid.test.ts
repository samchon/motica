import type { AutoMovieVector2Tuple } from "@automovie/interface";
import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { solidMeshPlanCentroid } from "./solidMeshPlanCentroid";

describe("solidMeshPlanCentroid", (): void => {
  test("returns the centroid of a counterclockwise triangle", (): void => {
    assert.deepEqual(solidMeshPlanCentroid([[0, 0], [3, 0], [0, 3]]), { success: true, value: [1, 1] });
  });

  test("refuses a clockwise or collinear triangle", (): void => {
    const triangles: AutoMovieVector2Tuple[][] = [
      [[0, 0], [0, 3], [3, 0]],
      [[0, 0], [1, 1], [2, 2]],
    ];
    for (const triangle of triangles) {
      const result: ReturnType<typeof solidMeshPlanCentroid> = solidMeshPlanCentroid(triangle);
      assert.ok(!result.success);
      assert.equal(result.value, null);
      assert.equal(result.errors.length, 1);
      assert.equal(result.errors[0]!.domain, "geometry");
      assert.equal(result.errors[0]!.kind, "mesh");
      assert.equal(result.errors[0]!.severity, "error");
      assert.equal(result.errors[0]!.path, "$input.points");
      assert.deepEqual(result.errors[0]!.value, triangle);
      assert.equal(result.errors[0]!.reason, "visibility triangle has no represented strict centroid");
    }
  });
});
