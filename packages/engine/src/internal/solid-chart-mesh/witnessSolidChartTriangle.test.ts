import type {
  AutoMovieVector2Tuple,
  IAutoMovieSolidMeshConstraints,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { witnessSolidChartTriangle } from "./witnessSolidChartTriangle";

/**
 * @evidence contracts/development/testing.md#behavioral-verification A constraint one period away must be tested on the probe's sheet, including when both endpoints are outside the triangle.
 * @evidence contracts/development/testing.md#independent-expectations The triangle spans ordinates zero through one. A segment across its full width crosses both legs at half height, touches its apex at one and misses it at the next representable ordinate.
 */
test("periodic witnesses keep the closed bounds of the lifted triangle", (): void => {
  const base: IAutoMovieSolidMeshConstraints.ISegment = { a: 0, b: 1, turn: 0 };
  const across: IAutoMovieSolidMeshConstraints.ISegment = { a: 2, b: 3, turn: 0 };
  const period: number = 4;
  for (const y of [4.5, 5, 5 + 2 ** -50]) {
    const vertices: Map<number, AutoMovieVector2Tuple> = new Map([
      [0, [0, 0]], [1, [2, 0]], [2, [-1, y]], [3, [3, y]],
    ]);
    assert.deepEqual(
      witnessSolidChartTriangle(vertices, [base, across], base, [1, 1], period),
      { success: true, value: y > 5 },
    );
  }
});
