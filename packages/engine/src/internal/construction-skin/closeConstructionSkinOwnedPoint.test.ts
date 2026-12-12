import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieSolidSurface } from "@automovie/interface";

import { requireGeometryValue } from "../test/engine/geometry/requireGeometryValue";
import { readMissingGeometryRefusal } from "../test/engine/geometry/readMissingGeometryRefusal";
import { closeConstructionSkinOwnedPoint } from "./closeConstructionSkinOwnedPoint";

describe("closeConstructionSkinOwnedPoint", () => {
  const jet: IAutoMovieSolidSurface["jet"] = () => ({
    success: true,
    value: {
      p: [0, 0, 0],
      u: [0, 0, 1],
      v: [0, 0, 0],
      uu: [0, 0, 0],
      uv: [0, 0, 0],
      vv: [0, 0, 0],
    },
  });

  test("replays the tip through the surface's point reader at phase zero", () => {
    const surface: IAutoMovieSolidSurface = {
      name: "tip",
      orientation: 1,
      jet,
      point: (u: number, v: number) => ({ success: true, value: [u, v, 7] }),
    };
    assert.deepEqual(requireGeometryValue(closeConstructionSkinOwnedPoint(surface, 3)), [3, 0, 7]);
  });

  test("refuses a surface without a point reader", () => {
    const refused = closeConstructionSkinOwnedPoint({ name: "tip", orientation: 1, jet }, 3);
    assert.match(readMissingGeometryRefusal(refused), /An owned original cap requires its surface Point0 reader\./);
    assert.ok(!refused.success);
    assert.equal(refused.errors[0]?.path, "$input.surface.point");
  });
});
