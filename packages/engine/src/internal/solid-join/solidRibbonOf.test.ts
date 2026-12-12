import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { requireGeometryValue } from "../test/engine/geometry/requireGeometryValue";
import type { IAutoMovieSolidSurface } from "@automovie/interface";

import { solidRibbonOf } from "./solidRibbonOf";

/* The graph z = u^2 + u v + v^2. */
const graph: IAutoMovieSolidSurface = {
  name: "graph",
  orientation: 1,
  jet: (u: number, v: number): ReturnType<IAutoMovieSolidSurface["jet"]> => ({
    success: true,
    value: {
      p: [u, v, u * u + u * v + v * v],
      u: [1, 0, 2 * u + v],
      v: [0, 1, u + 2 * v],
      uu: [0, 0, 2],
      uv: [0, 0, 1],
      vv: [0, 0, 2],
    },
  }),
};

describe("solidRibbonOf", () => {
  test("returns the jet of the chart line s -> (u, v) + a s (du, dv) by the chain rule", () => {
    // c' = a (du p_u + dv p_v) and c'' = a^2 (du^2 p_uu + 2 du dv p_uv + dv^2 p_vv) at (1, 2).
    assert.deepEqual(requireGeometryValue(solidRibbonOf(graph, 1, 2, 3, -1, 2)), {
      point: [1, 2, 7],
      first: [6, -2, 14],
      second: [0, 0, 56],
    });
  });
});
