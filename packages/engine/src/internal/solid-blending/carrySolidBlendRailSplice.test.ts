import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { requireGeometryValue } from "../test/engine/geometry/requireGeometryValue";
import type { AutoMovieVector3Tuple, IAutoMovieSolidSurface } from "@automovie/interface";


import type { BlendRailRibbonReader } from "./BlendRailRibbonReader";
import { carrySolidBlendRailSplice } from "./carrySolidBlendRailSplice";

describe("carrySolidBlendRailSplice", () => {
  const v = (x: number, y: number, z: number): AutoMovieVector3Tuple => [x, y, z];
  const strip: IAutoMovieSolidSurface = {
    name: "strip",
    orientation: 1,
    jet: (u: number, c: number): ReturnType<IAutoMovieSolidSurface["jet"]> => ({
      success: true,
      value: {
        p: v(u, c, 0),
        u: v(1, 0, 0),
        v: v(0, 1, 0),
        uu: v(0, 0, 1),
        uv: v(0, 0, 2),
        vv: v(0, 0, 3),
      },
    }),
  };
  const continuation: BlendRailRibbonReader = (s: number, c: number) => ({
    success: true,
    value: {
      p: v(s, c, 5),
      s: v(2, 0, 0),
      v: v(0, 3, 0),
      ss: v(0, 0, 4),
      sv: v(0, 0, 6),
      vv: v(0, 0, 8),
    },
  });
  const near = (actual: readonly number[], expected: readonly number[]): void =>
    actual.forEach((x, i) => assert.ok(Math.abs(x - expected[i]!) < 1e-12, `${i}: ${x} vs ${expected[i]}`));

  test("reads the continuation, its cross derivatives scaled by the slope, at the rail", () => {
    // slope = sign / length = -1 / 4.
    const jet = requireGeometryValue(carrySolidBlendRailSplice(strip, continuation, 2, 1, 0, -1, 4));
    near(jet.p, [0, 1, 5]);
    near(jet.u, [-0.5, 0, 0]);
    near(jet.v, [0, 3, 0]);
    near(jet.uu, [0, 0, 4 / 16]);
    near(jet.uv, [0, 0, -6 / 4]);
    near(jet.vv, [0, 0, 8]);
  });

  test("reads the strip itself from the edge share on", () => {
    assert.deepEqual(carrySolidBlendRailSplice(strip, continuation, 2, 1, 0.15, 1, 4), strip.jet(2, 1));
  });

  test("blends the points by the quintic weight between", () => {
    // t = 1/2: the continuation keeps weight 1/2.
    near(requireGeometryValue(carrySolidBlendRailSplice(strip, continuation, 2, 1, 0.075, 1, 4)).p, [(2 + 0.075) / 2, 1, 2.5]);
  });
});
