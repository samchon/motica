import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { requireGeometryValue } from "../test/engine/geometry/requireGeometryValue";
import type { IAutoMovieSolidSurface } from "@automovie/interface";


import { carrySolidBlendRailOn } from "./carrySolidBlendRailOn";

describe("carrySolidBlendRailOn", () => {
  // The paraboloid (u, v, u^2 + u v): S_u = (1, 0, 2u + v), S_v = (0, 1, u), S_uu = (0, 0, 2), S_uv = (0, 0, 1), S_vv = 0.
  const paraboloid: IAutoMovieSolidSurface = {
    name: "p",
    jet: (u: number, v: number): ReturnType<IAutoMovieSolidSurface["jet"]> => ({
      success: true,
      value: {
        p: [u, v, u * u + u * v],
        u: [1, 0, 2 * u + v],
        v: [0, 1, u],
        uu: [0, 0, 2],
        uv: [0, 0, 1],
        vv: [0, 0, 0],
      },
    }),
    orientation: 1,
  };

  test("carries a chart curve's derivatives onto the surface by the chain rule", () => {
    // The chart curve (1 + 2t, 3t^2) at t = 0: (u, v) = (1, 0), (u', v') = (2, 0), (u'', v'') = (0, 6).
    // On the surface, z = u^2 + u v = (1 + 2t)^2 + 3t^2 (1 + 2t): z' = 4, z'' = 8 + 6 = 14.
    assert.deepEqual(requireGeometryValue(carrySolidBlendRailOn(paraboloid, { p: [1, 0], d1: [2, 0], d2: [0, 6] })), {
      p: [1, 0, 1],
      d1: [2, 0, 4],
      d2: [0, 6, 14],
    });
  });
});
