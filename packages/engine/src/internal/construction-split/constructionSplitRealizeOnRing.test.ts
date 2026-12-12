import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { requireGeometryValue } from "../test/engine/geometry/requireGeometryValue";
import type { IAutoMovieSolidSurface } from "@automovie/interface";


import { constructionSplitRealizeOnRing } from "./constructionSplitRealizeOnRing";

describe("constructionSplitRealizeOnRing", () => {
  // The unit cylinder (cos v, sin v, u).
  const p: [number, number, number] = [1, 0, 3];
  const host: IAutoMovieSolidSurface = {
    name: "host",
    orientation: 1,
    jet: (u: number, v: number): ReturnType<IAutoMovieSolidSurface["jet"]> => ({
      success: true,
      value: {
        p: v === 0 ? p : [Math.cos(v), Math.sin(v), u],
        u: [0, 0, 1],
        v: [-Math.sin(v), Math.cos(v), 0],
        uu: [0, 0, 0],
        uv: [0, 0, 0],
        vv: [-Math.cos(v), -Math.sin(v), 0],
      },
    }),
  };

  test("scales the ring's phase derivatives by the rate and its square", () => {
    assert.deepEqual(requireGeometryValue(constructionSplitRealizeOnRing(host, 3, 0, 2)), {
      p: [1, 0, 3],
      d1: [-0, 2, 0],
      d2: [-4, -0, 0],
    });
  });

  test("copies the host's point", () => {
    assert.notEqual(requireGeometryValue(constructionSplitRealizeOnRing(host, 3, 0, 2)).p, p);
  });

  test("reverses the first derivative under a negative rate", () => {
    const point = requireGeometryValue(constructionSplitRealizeOnRing(host, 3, Math.PI / 2, -1));
    assert.ok(Math.abs(point.d1[0] - 1) < 1e-15 && Math.abs(point.d1[1]) < 1e-15);
    assert.ok(Math.abs(point.d2[1] + 1) < 1e-15);
  });
});
