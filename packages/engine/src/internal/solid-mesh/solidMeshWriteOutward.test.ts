import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieSolidSurface } from "@automovie/interface";

import { solidMeshWriteOutward } from "./solidMeshWriteOutward";

function plane(orientation: 1 | -1): IAutoMovieSolidSurface {
  return {
    name: "plane",
    orientation,
    jet: (u: number, v: number): ReturnType<IAutoMovieSolidSurface["jet"]> => ({ success: true, value: {
      p: [u, v, 0],
      u: [2, 0, 0],
      v: [0, 3, 0],
      uu: [0, 0, 0],
      uv: [0, 0, 0],
      vv: [0, 0, 0],
    } }),
  };
}

describe("solidMeshWriteOutward", (): void => {
  test("scales the tangent cross product by the surface orientation", (): void => {
    assert.deepEqual(solidMeshWriteOutward(plane(1), 0.2, 0.4), { success: true, value: [0, 0, 6] });
    assert.deepEqual(solidMeshWriteOutward(plane(-1), 0.2, 0.4), { success: true, value: [-0, -0, -6] });
  });
});
