import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieLoftChain } from "@automovie/interface";

import { requireGeometryValue } from "../../test/engine/geometry/requireGeometryValue";
import { axis } from "./axis";

const slopes: number[] = [0.1, 0.1, 0.1, 0.1, 0, 0, 0, 0];
const chain: IAutoMovieLoftChain = {
  name: "column",
  basis: "spline",
  order: 4,
  rule: "polar",
  samples: 4,
  layers: [
    { y: 0, coefficients: [3, 1, -1, 1, 3, 5, 3, 1], slopes },
    { y: 10, coefficients: [4, 2, 0, 2, 3, 5, 3, 1], slopes },
  ],
};

function close(actual: readonly number[], expected: readonly number[]): void {
  assert.equal(actual.length, expected.length);
  actual.forEach((value: number, index: number): void =>
    assert.ok(Math.abs(value - expected[index]!) <= 1e-12, `component ${index}: ${value}`),
  );
}

describe("axis", () => {
  test("places the control mean in the horizontal station frame", () => {
    // The x controls average 1 at the bottom and 2 at the top, so 1.25 at 2.5.
    close(requireGeometryValue(axis(chain, 2.5)), [1.25, 2.5, 3]);
  });

  test("lifts the centre along the frame normal by the mean lift", () => {
    const zero: number[] = [0, 0, 0, 0];
    const lifted: IAutoMovieLoftChain = {
      ...chain,
      layers: chain.layers.map((layer) => ({
        ...layer,
        lift: [1, 2, 3, 2],
        liftSlopes: zero,
        liftCurvatures: zero,
      })),
    };
    close(requireGeometryValue(axis(lifted, 2.5)), [1.25, 4.5, 3]);
  });
});
