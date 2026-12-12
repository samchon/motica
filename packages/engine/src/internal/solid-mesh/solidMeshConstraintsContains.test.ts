import { readGeometryFailureReason } from "../geometry-result/readGeometryFailureReason";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieVector2Tuple, IAutoMovieGeometryError, IAutoMovieResult } from "@automovie/interface";

import { solidMeshConstraintsContains } from "./solidMeshConstraintsContains";

const VERTICES: ReadonlyMap<number, Readonly<AutoMovieVector2Tuple>> = new Map<number, Readonly<AutoMovieVector2Tuple>>([
  [0, [0, 0]],
  [1, [2, 2]],
  [2, [0, 9]],
  [3, [1, 1]],
]);

function value(result: IAutoMovieResult<boolean, IAutoMovieGeometryError, null>): boolean | string {
  return result.success ? result.value : readGeometryFailureReason(result);
}

describe("solidMeshConstraintsContains", (): void => {
  test("finds points on a closed segment and rejects points beside it", (): void => {
    const segments = [{ a: 0, b: 1, turn: 0 }];
    assert.equal(value(solidMeshConstraintsContains(VERTICES, segments, [1, 1])), true);
    assert.equal(value(solidMeshConstraintsContains(VERTICES, segments, [2, 2])), true);
    assert.equal(value(solidMeshConstraintsContains(VERTICES, segments, [1, 1.5])), false);
    assert.equal(value(solidMeshConstraintsContains(VERTICES, segments, [3, 3])), false);
    assert.equal(value(solidMeshConstraintsContains(VERTICES, [], [1, 1])), false);
  });

  test("reads a turned segment and the point's period images", (): void => {
    // With period 10 and one turn, vertex 3 lifts to (1, 11): the segment
    // from (0, 9) rises by two per unit, through (0.5, 10).
    const segments = [{ a: 2, b: 3, turn: 1 }];
    assert.equal(value(solidMeshConstraintsContains(VERTICES, segments, [0.5, 10], 10)), true);
    assert.equal(value(solidMeshConstraintsContains(VERTICES, segments, [0.5, 0], 10)), true);
    assert.equal(value(solidMeshConstraintsContains(VERTICES, segments, [0.5, 20], 10)), true);
    assert.equal(value(solidMeshConstraintsContains(VERTICES, segments, [0.5, 5], 10)), false);
  });

  test("refuses malformed queries and unavailable endpoints", (): void => {
    const coordinates: string = "constraint membership needs coordinates and a positive period";
    const endpoint: string = "constraint membership has an unavailable endpoint or invalid turn";
    assert.equal(value(solidMeshConstraintsContains(VERTICES, [], [1, 1, 1] as unknown as AutoMovieVector2Tuple)), coordinates);
    assert.equal(value(solidMeshConstraintsContains(VERTICES, [], [1, 1], 0)), coordinates);
    assert.equal(value(solidMeshConstraintsContains(VERTICES, [{ a: 0, b: 9, turn: 0 }], [1, 1])), endpoint);
    assert.equal(value(solidMeshConstraintsContains(VERTICES, [{ a: 2, b: 3, turn: 1 }], [1, 1])), endpoint);
  });
});
