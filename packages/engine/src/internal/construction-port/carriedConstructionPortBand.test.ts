import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieSolidSurface } from "@automovie/interface";


import { carriedConstructionPortBand } from "./carriedConstructionPortBand";
import { requireGeometryValue } from "../test/engine/geometry/requireGeometryValue";

describe("carriedConstructionPortBand", () => {
  const surface = (name: string, k: number): IAutoMovieSolidSurface => ({
    name,
    orientation: 1,
    jet: (u, c) => ({ success: true, value: {
      p: [k * u, k * c, k],
      u: [k, 0, 0],
      v: [0, k, 0],
      uu: [k, 0, 0],
      uv: [0, k, 0],
      vv: [0, 0, k],
    } }),
  });
  const band: IAutoMovieSolidSurface = { ...surface("band", 1), domain: [0, 4], period: 2 * Math.PI, orientation: -1 };

  test("adds the shaped term and removes the plain one", () => {
    // 1 + 3 - 2 = 2 times every member.
    const carried = carriedConstructionPortBand(band, surface("shaped", 3), surface("plain", 2));
    assert.deepEqual(requireGeometryValue(carried.jet(1, 2)), {
      p: [2, 4, 2],
      u: [2, 0, 0],
      v: [0, 2, 0],
      uu: [2, 0, 0],
      uv: [0, 2, 0],
      vv: [0, 0, 2],
    });
  });

  test("keeps the band's own chart members", () => {
    const carried: IAutoMovieSolidSurface = carriedConstructionPortBand(band, surface("shaped", 3), surface("plain", 2));
    assert.equal(carried.name, "band");
    assert.equal(carried.orientation, -1);
    assert.deepEqual(carried.domain, [0, 4]);
    assert.equal(carried.period, 2 * Math.PI);
  });
});
