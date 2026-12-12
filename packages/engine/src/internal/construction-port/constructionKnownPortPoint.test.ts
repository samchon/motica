import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  AutoMovieVector2Tuple,
  AutoMovieVector3Tuple,
  IAutoMovieConstructionKnownPortSide,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { requireGeometryValue } from "../test/engine/geometry/requireGeometryValue";

import { constructionKnownPortPoint } from "./constructionKnownPortPoint";

describe("constructionKnownPortPoint", () => {
  // The map doubles the clock into the field's station and keeps the transverse share as its phase.
  const map: IAutoMovieConstructionKnownPortSide["map"] = {
    domain: [0, 4],
    transverse: [0, 1],
    point: (u: number, v: number): AutoMovieVector2Tuple => [2 * u, v],
    jet: () => null,
  };
  const jet: IAutoMovieSolidSurface["jet"] = (u, v) => ({ success: true, value: {
    p: [u, v, 1],
    u: [1, 0, 0],
    v: [0, 1, 0],
    uu: [0, 0, 0],
    uv: [0, 0, 0],
    vv: [0, 0, 0],
  } });

  test("reads the field's jet point at the mapped chart point", () => {
    const side: IAutoMovieConstructionKnownPortSide = { map, field: { name: "field", orientation: 1, jet } };
    assert.deepEqual(requireGeometryValue(constructionKnownPortPoint(side, 1.5, 0.25)), [3, 0.25, 1]);
  });

  test("prefers the field's own point reader", () => {
    const side: IAutoMovieConstructionKnownPortSide = {
      map,
      field: { name: "field", orientation: 1, jet, point: (u, v) => ({ success: true, value: [u, v, 0] }) },
    };
    assert.deepEqual(requireGeometryValue(constructionKnownPortPoint(side, 1.5, 0.25)), [3, 0.25, 0]);
  });

  test("returns a copy the caller owns", () => {
    const shared: AutoMovieVector3Tuple = [5, 6, 7];
    const side: IAutoMovieConstructionKnownPortSide = {
      map,
      field: { name: "field", orientation: 1, jet, point: () => ({ success: true, value: shared }) },
    };
    const point = requireGeometryValue(constructionKnownPortPoint(side, 0, 0));
    assert.deepEqual(point, shared);
    assert.notEqual(point, shared);
  });

  test("refuses a mapped station outside the field's domain", () => {
    const side: IAutoMovieConstructionKnownPortSide = { map, field: { name: "field", orientation: 1, domain: [0, 2], jet } };
    assert(!constructionKnownPortPoint(side, 1.5, 0).success);
  });
});
