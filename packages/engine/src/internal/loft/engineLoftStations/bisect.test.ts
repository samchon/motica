import assert from "node:assert/strict";
import { requireGeometryValue } from "../../test/engine/geometry/requireGeometryValue";
import { describe, test } from "vitest";
import type { IAutoMovieLoftChain } from "@automovie/interface";

import { bisect } from "./bisect";

/**
 * A first-harmonic circle chain on unframed layers: the bottom radius 10 mm
 * rises at 1 mm/mm and the top radius 10 mm is flat, so the cubic Hermite
 * radius is 10 + 10 (u³ - 2u² + u) along u = y / 10.
 */
function bulge(): IAutoMovieLoftChain {
  return {
    name: "bulge",
    order: 1,
    rule: "polar",
    samples: 8,
    layers: [
      { y: 0, coefficients: [0, 10, 0, 0, 0, 10], slopes: [0, 1, 0, 0, 0, 1] },
      { y: 10, coefficients: [0, 10, 0, 0, 0, 10], slopes: [0, 0, 0, 0, 0, 0] },
    ],
  };
}

describe("bisect", () => {
  test("keeps only the interval ends and interior layers under an infinite tolerance", () => {
    const chain: IAutoMovieLoftChain = bulge();
    chain.layers.splice(1, 0, {
      y: 4,
      coefficients: [0, 10, 0, 0, 0, 10],
      slopes: [0, 0, 0, 0, 0, 0],
    });
    assert.deepEqual(requireGeometryValue(bisect(chain, 0, 10, Infinity)), [0, 4, 10]);
    assert.deepEqual(requireGeometryValue(bisect(chain, 2, 10, Infinity)), [2, 4, 10]);
  });

  test("halves every interval down to its depth when nothing is tolerated", () => {
    assert.deepEqual(requireGeometryValue(bisect(bulge(), 0, 10, -1, 2)), [0, 2.5, 5, 7.5, 10]);
    assert.deepEqual(requireGeometryValue(bisect(bulge(), 0, 10, -1, 0)), [0, 10]);
  });

  test("splits only where the midpoint misses the chord by more than the tolerance", () => {
    // Midpoint misses: 1.25 mm on [0, 10], 0.78125 on [0, 5] and 0.15625 on [5, 10].
    assert.deepEqual(requireGeometryValue(bisect(bulge(), 0, 10, 2)), [0, 10]);
    assert.deepEqual(requireGeometryValue(bisect(bulge(), 0, 10, 1)), [0, 5, 10]);
    assert.deepEqual(requireGeometryValue(bisect(bulge(), 0, 10, 0.5)), [0, 2.5, 5, 10]);
  });
});
