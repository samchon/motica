import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieVector3 } from "@automovie/interface";

import type { IJointTransform } from "./IJointTransform";
import { prepareBlendLinear } from "./prepareBlendLinear";

const UNUSED = { x: 0, y: 0, z: 0, w: 0 };
const UNSCALED = { scaled: false, stretch: new Float64Array(9), offset: { x: 0, y: 0, z: 0 } };
const H: number = Math.SQRT1_2;
// A shift by +x, and a quarter turn about +z.
const JOINTS: IJointTransform[] = [
  { rotation: { x: 0, y: 0, z: 0, w: 1 }, translation: { x: 1, y: 0, z: 0 }, dual: UNUSED, ...UNSCALED },
  { rotation: { x: 0, y: 0, z: H, w: H }, translation: { x: 0, y: 0, z: 0 }, dual: UNUSED, ...UNSCALED },
];

function near(actual: IAutoMovieVector3, expected: IAutoMovieVector3): void {
  for (const key of ["x", "y", "z"] as const) assert.ok(Math.abs(actual[key] - expected[key]) <= 1e-12, `${key}: ${actual[key]}`);
}

describe("prepareBlendLinear", () => {
  test("averages each joint's transformed point by weight", () => {
    // (2, 0, 0) and (0, 1, 0) weighed 1 : 3.
    const blend = prepareBlendLinear([[{ joint: 0, weight: 1 }, { joint: 1, weight: 3 }]]);
    near(blend(JOINTS, 0, { x: 1, y: 0, z: 0 }), { x: 0.5, y: 0.75, z: 0 });
  });

  test("normalizes weights that do not sum to one and skips zero weights", () => {
    const blend = prepareBlendLinear([[{ joint: 0, weight: 2 }, { joint: 1, weight: 0 }]]);
    near(blend(JOINTS, 0, { x: 1, y: 2, z: 3 }), { x: 2, y: 2, z: 3 });
  });
});
