import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { readMissingGeometryRefusal } from "../test/engine/geometry/readMissingGeometryRefusal";
import type { IAutoMovieLoftChain } from "@automovie/interface";


import { constructionBoundaryLift } from "./constructionBoundaryLift";

describe("constructionBoundaryLift", () => {
  const layer = (rows: Partial<IAutoMovieLoftChain.ILayer>): IAutoMovieLoftChain.ILayer => ({ y: 0, coefficients: [], slopes: [], ...rows });

  test("reads the declared zero displacement without a lift", () => {
    assert.deepEqual(constructionBoundaryLift(layer({}), 3), { success: true, value: [0, 0, 0] });
  });

  test("reads a phase-constant lift and its two derivatives", () => {
    assert.deepEqual(
      constructionBoundaryLift(layer({ lift: [1, 1, 1], liftSlopes: [2, 2, 2], liftCurvatures: [3, 3, 3] }), 3),
      { success: true, value: [1, 2, 3] },
    );
  });

  test("refuses a lift missing an order or a row of another order", () => {
    const reason: string = "A shared native end needs actual complete lift2.";
    assert.equal(
      readMissingGeometryRefusal(constructionBoundaryLift(layer({ lift: [1, 1, 1] }), 3)),
      reason,
    );
    assert.equal(
      readMissingGeometryRefusal(constructionBoundaryLift(layer({ lift: [1, 1], liftSlopes: [2, 2, 2], liftCurvatures: [3, 3, 3] }), 3)),
      reason,
    );
  });

  test("refuses a phase-dependent lift", () => {
    assert.equal(
      readMissingGeometryRefusal(constructionBoundaryLift(layer({ lift: [1, 2, 1], liftSlopes: [2, 2, 2], liftCurvatures: [3, 3, 3] }), 3)),
      "Different section orders do not support phase-dependent lift2.",
    );
  });
});
