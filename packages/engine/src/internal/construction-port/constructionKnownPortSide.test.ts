import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  AutoMovieVector2Tuple,
  IAutoMovieConstructionKnownPort,
  IAutoMovieConstructionKnownPortSource,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { requireGeometryValue } from "../test/engine/geometry/requireGeometryValue";

import { constructionKnownPortSide } from "./constructionKnownPortSide";

describe("constructionKnownPortSide", () => {
  const field: IAutoMovieSolidSurface = {
    name: "arm",
    orientation: 1,
    jet: () => ({ success: true, value: {
      p: [0, 0, 0],
      u: [1, 0, 0],
      v: [0, 1, 0],
      uu: [0, 0, 0],
      uv: [0, 0, 0],
      vv: [0, 0, 0],
    } }),
  };
  const map: IAutoMovieConstructionKnownPortSource.IMap = {
    domain: [0, 1],
    transverse: [0, 1],
    point: (u: number, v: number): AutoMovieVector2Tuple => [u, v],
    jet: () => null,
  };
  const source = {
    fields: new Map([["arm", field]]),
    maps: new Map([["arm.map", map]]),
  } as unknown as IAutoMovieConstructionKnownPortSource;
  const side: IAutoMovieConstructionKnownPort.ISide = {
    field: "arm",
    map: "arm.map",
    boundary: "arm.end",
    material: "skin",
    binding: "arm.bind",
  };

  test("resolves the side's field and map owners", () => {
    const resolved = requireGeometryValue(constructionKnownPortSide(source, side));
    assert.equal(resolved.field, field);
    assert.equal(resolved.map, map);
  });

  test("refuses an unknown field or map", () => {
    for (const input of [{ ...side, field: "leg" }, { ...side, map: "leg.map" }])
      assert(!constructionKnownPortSide(source, input).success);
  });

  test("refuses an empty boundary, material or binding reference", () => {
    for (const key of ["boundary", "material", "binding"] as const) {
      const refused = constructionKnownPortSide(source, { ...side, [key]: "" });
      assert(!refused.success);
      assert.match(
        refused.errors[0]!.reason,
        /A known port has a missing original field\/map\/boundary\/material\/binding owner\./,
      );
    }
  });
});
