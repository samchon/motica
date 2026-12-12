import assert from "node:assert/strict";
import { requireGeometryValue } from "../../test/engine/geometry/requireGeometryValue";
import { describe, test } from "vitest";
import type { IAutoMovieLoftChain } from "@automovie/interface";

import { ring } from "./ring";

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

describe("ring", () => {
  test("samples the section's world points at the given phases, in order", () => {
    // At 2.5 the x controls are [3.25, 1.25, -0.75, 1.25]: the knot at phase 0
    // weighs them 2/3 and 1/6, 1/6, so x = 1.25 + 4/3; phase pi mirrors it.
    const [front, back] = requireGeometryValue(ring(chain, 2.5, [0, Math.PI]));
    close(front!, [1.25 + 4 / 3, 2.5, 3]);
    close(back!, [1.25 - 4 / 3, 2.5, 3]);
  });

  test("returns no point for no phase", () => {
    assert.deepEqual(requireGeometryValue(ring(chain, 2.5, [])), []);
  });
});
