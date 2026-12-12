import assert from "node:assert/strict";
import { requireGeometryValue } from "../../test/engine/geometry/requireGeometryValue";
import { describe, test } from "vitest";
import type { IAutoMovieLoftChain } from "@automovie/interface";

import { lazy } from "./lazy";

// A spline chain of order 4 whose section is the fixed point (2, -5) at every station.
const layer = (y: number, lift?: number[]): IAutoMovieLoftChain.ILayer => ({
  y,
  coefficients: [2, 2, 2, 2, -5, -5, -5, -5],
  slopes: [0, 0, 0, 0, 0, 0, 0, 0],
  ...(lift === undefined ? {} : { lift, liftSlopes: [0, 0, 0, 0] }),
});
const chain = (lift?: number[]): IAutoMovieLoftChain => ({
  name: "column",
  basis: "spline",
  order: 4,
  rule: "polar",
  samples: 4,
  layers: [layer(0, lift), layer(10, lift)],
});
const near = (actual: readonly number[], expected: readonly number[]): void =>
  actual.forEach((x, i) => assert.ok(Math.abs(x - expected[i]!) < 1e-12, `${i}: ${x} vs ${expected[i]}`));

describe("lazy", () => {
  test("places the section in the station's horizontal frame at every phase", () => {
    const read = requireGeometryValue(lazy(chain(), 3.5));
    for (const t of [0, 1.2, 4, -2]) near(requireGeometryValue(read(t)), [2, 3.5, -5]);
  });

  test("raises a lifted section along the frame normal", () => {
    // The frame (x, z) has normal v × u = +y; a constant lift of 1.5 moves the point by 1.5 along it.
    near(requireGeometryValue(requireGeometryValue(lazy(chain([1.5, 1.5, 1.5, 1.5]), 3.5))(0.7)), [2, 5, -5]);
  });
});
