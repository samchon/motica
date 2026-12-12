import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { requireGeometryValue } from "../test/engine/geometry/requireGeometryValue";
import type { IAutoMovieConstructionBandEdge, IAutoMovieSolidSurface } from "@automovie/interface";


import { constructionSplitRealizeEnds } from "./constructionSplitRealizeEnds";

describe("constructionSplitRealizeEnds", () => {
  const surface: IAutoMovieSolidSurface = {
    name: "child",
    orientation: 1,
    jet: (): ReturnType<IAutoMovieSolidSurface["jet"]> => ({
      success: true,
      value: {
        p: [0, 0, 0],
        u: [1, 0, 0],
        v: [0, 1, 0],
        uu: [0, 0, 0],
        uv: [0, 0, 0],
        vv: [0, 0, 0],
      },
    }),
  };
  // The child's rail stands at station 5 + clock, its phase twice the clock.
  const edge: IAutoMovieConstructionBandEdge = {
    surface,
    rail: (clock: number) => ({ success: true, value: { u: 5 + clock, v: 2 * clock } }),
    clock: (phase: number): number => phase / 2,
  };

  test("reads chords on both sides without a carried edge", () => {
    assert.deepEqual(constructionSplitRealizeEnds(undefined, 8, 40), { band: {}, child: {} });
  });

  test("maps a point past the band's end to the child's rail at its clock", () => {
    const { band } = constructionSplitRealizeEnds(edge, 8, 40);
    assert.equal(band.exact?.count, 8);
    assert.deepEqual(requireGeometryValue(band.exact!.across(99, 1.5)), { u: 6.5, v: 3 });
  });

  test("maps a point past the child's rail to the band's end at the matching clock", () => {
    const { child } = constructionSplitRealizeEnds(edge, 8, 40);
    assert.equal(child.exact?.count, 8);
    assert.deepEqual(requireGeometryValue(child.exact!.across(99, 3)), { u: 40, v: 1.5 });
  });
});
