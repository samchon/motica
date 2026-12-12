import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieConstraintViolation,
  IAutoMovieKeyframe,
  IAutoMovieSkeleton,
  IAutoMovieTransform,
  IAutoMovieValidateSelfIntersection,
  IAutoMovieConstraintValidation,
} from "@automovie/interface";

import { validateSelfIntersection } from "./validateSelfIntersection";

const at = (x: number, y: number, z: number): IAutoMovieTransform => ({
  translation: { x, y, z },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
  scale: { x: 1, y: 1, z: 1 },
});

// Four arm bones hang from the hips at fixed rest offsets; the left capsule
// runs from leftUpperArm to leftLowerArm, the right one likewise.
function skeleton(rightY: number): IAutoMovieSkeleton {
  return {
    id: "rig",
    bones: [
      { bone: "hips", parent: null, rest: at(0, 0, 0), constraint: null },
      { bone: "leftUpperArm", parent: "hips", rest: at(-1, 0, 0), constraint: null },
      { bone: "leftLowerArm", parent: "hips", rest: at(1, 0, 0), constraint: null },
      { bone: "rightUpperArm", parent: "hips", rest: at(0, rightY, -1), constraint: null },
      { bone: "rightLowerArm", parent: "hips", rest: at(0, rightY, 1), constraint: null },
    ],
  } as IAutoMovieSkeleton;
}

const key = (time: number): IAutoMovieKeyframe => ({
  time,
  pose: { skeleton: "rig", root: at(0, 0, 0), joints: [] },
  expression: null,
  easing: "linear",
  bezier: null,
});

const pair = {
  first: { from: "leftUpperArm", to: "leftLowerArm", radius: 0.1 },
  second: { from: "rightUpperArm", to: "rightLowerArm", radius: 0.1 },
};

function check(rightY: number, extra: object = {}): IAutoMovieConstraintValidation {
  return validateSelfIntersection({
    motion: { id: "m", skeleton: "rig", duration: 1, loop: "none", keyframes: [key(0), key(1)] },
    skeleton: skeleton(rightY),
    pairs: [pair],
    sampleRate: 1,
    ...extra,
  } as IAutoMovieValidateSelfIntersection.IProps);
}

const findings = (result: IAutoMovieConstraintValidation): IAutoMovieConstraintViolation[] =>
  [...(result.success ? [] : result.errors), ...(result.warnings ?? [])];

describe("validateSelfIntersection", (): void => {
  test("crossing centerlines warn at every sample by the summed radii", (): void => {
    // The segments cross at the origin: distance 0 against a 0.2 m minimum.
    const result = check(0);
    assert.equal(result.success, true);
    const warnings = findings(result);
    assert.deepEqual(
      warnings.map((v) => v.path),
      ["$input.pairs[0].samples[0].distance", "$input.pairs[0].samples[1].distance"],
    );
    assert.ok(warnings.every((v) => Math.abs((v.overshoot ?? Number.NaN) - 0.2) < 1e-12));
  });

  test("centerlines farther apart than the summed radii pass", (): void => {
    // 0.25 m apart at the closest points, above the 0.2 m minimum.
    assert.deepEqual(findings(check(0.25)), []);
  });

  test("a declared physics intent suppresses the near-contact warnings", (): void => {
    assert.deepEqual(check(0, { physicsIntent: "embrace" }), { success: true, value: null });
  });

  test("a nonpositive sample rate is refused before any pose is read", (): void => {
    const result = check(0, { sampleRate: 0 });
    assert.equal(result.success, false);
    assert.equal(findings(result).length, 1);
  });

  test("capsule faults precede the distance warnings of the admitted pairs", (): void => {
    const result = check(0, {
      pairs: [{ ...pair, first: { ...pair.first, from: "tail" } }, pair],
    });
    assert.equal(result.success, false);
    const all = findings(result).map((v) => v.path);
    assert.match(all[0]!, /^\$input\.pairs\[0\]\.first/);
    assert.deepEqual(all.slice(-2), [
      "$input.pairs[1].samples[0].distance",
      "$input.pairs[1].samples[1].distance",
    ]);
  });
});
