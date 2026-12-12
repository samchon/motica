import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieSolidSurface } from "@automovie/interface";

import { requireGeometryValue } from "../test/engine/geometry/requireGeometryValue";

import { constructionKnownPortRegular } from "./constructionKnownPortRegular";

describe("constructionKnownPortRegular", () => {
  const jet = (u: [number, number, number], v: [number, number, number]): IAutoMovieSolidSurface.IJet => ({
    p: [1, 2, 3],
    u,
    v,
    uu: [0, 0, 0],
    uv: [0, 0, 0],
    vv: [0, 0, 0],
  });

  test("passes a jet with a regular tangent plane through unchanged", () => {
    const regular: IAutoMovieSolidSurface.IJet = jet([1, 0, 0], [0, 3, 0]);
    assert.equal(requireGeometryValue(constructionKnownPortRegular(regular)), regular);
  });

  test("refuses parallel tangents", () => {
    assert(!constructionKnownPortRegular(jet([1, 2, 0], [-2, -4, 0])).success);
  });

  test("refuses a vanished tangent", () => {
    const refused = constructionKnownPortRegular(jet([1, 0, 0], [0, 0, 0]));
    assert(!refused.success);
    assert.match(
      refused.errors[0]!.reason,
      /The actual known-port query has no regular tangent plane\./,
    );
  });
});
