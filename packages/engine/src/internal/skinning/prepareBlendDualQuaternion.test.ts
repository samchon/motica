import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieQuaternion, IAutoMovieVector3 } from "@automovie/interface";

import type { IInfluence } from "./IInfluence";
import type { IJointTransform } from "./IJointTransform";
import { prepareBlendDualQuaternion } from "./prepareBlendDualQuaternion";

// The dual part of a rigid transform: d = t q / 2, with t a pure quaternion.
function rigid(rotation: IAutoMovieQuaternion, translation: IAutoMovieVector3): IJointTransform {
  const { x: a, y: b, z: c } = translation;
  const { x, y, z, w } = rotation;
  return {
    rotation,
    translation,
    dual: {
      x: (a * w + b * z - c * y) / 2,
      y: (-a * z + b * w + c * x) / 2,
      z: (a * y - b * x + c * w) / 2,
      w: (-a * x - b * y - c * z) / 2,
    },
    scaled: false,
    stretch: new Float64Array(9),
    offset: { x: 0, y: 0, z: 0 },
  };
}

function negated(joint: IJointTransform): IJointTransform {
  const flip = (q: IAutoMovieQuaternion): IAutoMovieQuaternion => ({ x: -q.x, y: -q.y, z: -q.z, w: -q.w });
  return { ...joint, rotation: flip(joint.rotation), dual: flip(joint.dual) };
}

function near(actual: IAutoMovieVector3, expected: IAutoMovieVector3): void {
  for (const key of ["x", "y", "z"] as const) assert.ok(Math.abs(actual[key] - expected[key]) <= 1e-12, `${key}: ${actual[key]} vs ${expected[key]}`);
}

const H: number = Math.SQRT1_2;
// A quarter turn about +z, then a shift by (1, 2, 3).
const TURN: IJointTransform = rigid({ x: 0, y: 0, z: H, w: H }, { x: 1, y: 2, z: 3 });
const STILL: IJointTransform = rigid({ x: 0, y: 0, z: 0, w: 1 }, { x: 0, y: 0, z: 0 });

function four(...weights: number[]): IInfluence[] {
  return weights.map((weight: number, joint: number): IInfluence => ({ joint, weight }));
}

describe("prepareBlendDualQuaternion", () => {
  test("applies one fully weighted joint's rigid transform", () => {
    // R (1, 0, 0) + t = (0, 1, 0) + (1, 2, 3).
    const blend = prepareBlendDualQuaternion([four(0, 1, 0, 0)]);
    near(blend([STILL, TURN, STILL, STILL], 0, { x: 1, y: 0, z: 0 }), { x: 1, y: 3, z: 3 });
  });

  test("aligns an antipodal quaternion to the heaviest joint before blending", () => {
    // q and -q are the same rotation: the blend of the two is that transform.
    const blend = prepareBlendDualQuaternion([four(0.6, 0.4, 0, 0)]);
    near(blend([TURN, negated(TURN), STILL, STILL], 0, { x: 1, y: 0, z: 0 }), { x: 1, y: 3, z: 3 });
  });
});
