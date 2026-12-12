import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { requireGeometryValue } from "../test/engine/geometry/requireGeometryValue";
import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type { IAutoMovieSolidSurface } from "@automovie/interface";


import { createConstructionSeedsNearest } from "./createConstructionSeedsNearest";

describe("createConstructionSeedsNearest", () => {
  const jet: IAutoMovieSolidSurface["jet"] = (u, v) => ({
    success: true,
    value: {
      p: [u, v, 0],
      u: [1, 0, 0],
      v: [0, 1, 0],
      uu: [0, 0, 0],
      uv: [0, 0, 0],
      vv: [0, 0, 0],
    },
  });

  test("finds the nearest point of the 17 x 32 grid over the domain and period", () => {
    // Domain [0, 16] and period 32 put the grid on whole numbers.
    const plane: IAutoMovieSolidSurface = { name: "plane", orientation: 1, domain: [0, 16], period: 32, jet };
    assert.deepEqual(requireGeometryValue(createConstructionSeedsNearest(plane, [3.4, 7.6, 5])), [3, 8]);
  });

  test("keeps the first of equally near grid points", () => {
    const plane: IAutoMovieSolidSurface = { name: "plane", orientation: 1, domain: [0, 16], period: 32, jet };
    assert.deepEqual(requireGeometryValue(createConstructionSeedsNearest(plane, [3.5, 8, 0])), [3, 8]);
  });

  test("reads the unit chart without a domain or period", () => {
    const plane: IAutoMovieSolidSurface = { name: "plane", orientation: 1, jet };
    assert.deepEqual(requireGeometryValue(createConstructionSeedsNearest(plane, [0.5, 0.25, 0])), [0.5, 0.25]);
    assert.deepEqual(requireGeometryValue(createConstructionSeedsNearest(plane, [2, 2, 0])), [1, 0.96875]);
  });

  test("retains the source refusal when no coarse seed can be realized", () => {
    const failure: ReturnType<IAutoMovieSolidSurface["jet"]> = refuseGeometry(
      "surface",
      "The chart cannot be sampled.",
      { path: "$input.chart" },
    );
    const surface: IAutoMovieSolidSurface = {
      name: "refused",
      orientation: 1,
      jet: () => failure,
    };
    assert.strictEqual(createConstructionSeedsNearest(surface, [0, 0, 0]), failure);
  });
});
