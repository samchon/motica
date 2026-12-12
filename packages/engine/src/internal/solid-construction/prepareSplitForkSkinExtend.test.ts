import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { requireGeometryValue } from "../test/engine/geometry/requireGeometryValue";
import type { IAutoMovieSolidSurface } from "@automovie/interface";


import { prepareSplitForkSkinExtend } from "./prepareSplitForkSkinExtend";

describe("prepareSplitForkSkinExtend", () => {
  // A surface quadratic in the station u: (u, c, u^2 + u c - 3 c^2).
  const quadratic = (u: number, c: number): IAutoMovieSolidSurface.IJet => ({
    p: [u, c, u * u + u * c - 3 * c * c],
    u: [1, 0, 2 * u + c],
    v: [0, 1, u - 6 * c],
    uu: [0, 0, 2],
    uv: [0, 0, 1],
    vv: [0, 0, -6],
  });
  const host = (jet: (u: number, c: number) => IAutoMovieSolidSurface.IJet, stations: number[] = []): IAutoMovieSolidSurface => ({
    name: "host",
    jet: (u: number, c: number): ReturnType<IAutoMovieSolidSurface["jet"]> => {
      stations.push(u);
      return { success: true, value: jet(u, c) };
    },
    orientation: 1,
  });

  test("reads the host itself on the kept side", () => {
    assert.deepEqual(requireGeometryValue(prepareSplitForkSkinExtend(host(quadratic), 2, 1, 0.5, 0.25)), quadratic(2.5, 0.25));
    assert.deepEqual(requireGeometryValue(prepareSplitForkSkinExtend(host(quadratic), 2, -1, -0.5, 0.25)), quadratic(1.5, 0.25));
  });

  test("extends past the edge from kept-side samples only", () => {
    const stations: number[] = [];
    requireGeometryValue(prepareSplitForkSkinExtend(host(quadratic, stations), 2, 1, -0.5, 0.25));
    assert.deepEqual([...stations].sort(), [2, 2.5, 3]);
  });

  test("reproduces a surface quadratic in the station exactly", () => {
    // 3 f(0) - 3 f(-s) + f(-2s) and 3 f'(-s) - 2 f'(-2s) and 4 f''(-2s) - 3 f''(-s) are exact through degree two.
    assert.deepEqual(requireGeometryValue(prepareSplitForkSkinExtend(host(quadratic), 2, 1, -0.5, 0.25)), quadratic(1.5, 0.25));
  });
});
