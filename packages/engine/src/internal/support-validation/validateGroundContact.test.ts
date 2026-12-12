import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieConstraintViolation,
  IAutoMovieKeyframe,
  IAutoMovieMotion,
  IAutoMovieSkeleton,
  IAutoMovieTransform,
  IAutoMovieConstraintValidation,
} from "@automovie/interface";

import { makeMotion } from "../test/engine/makeMotion";
import { validateGroundContact } from "./validateGroundContact";

function at(x: number, y: number, z: number): IAutoMovieTransform {
  return {
    translation: { x, y, z },
    rotation: { x: 0, y: 0, z: 0, w: 1 },
    scale: { x: 1, y: 1, z: 1 },
  };
}

/** The left foot rests exactly on y = 0 when the root is at the origin. */
const LEG: IAutoMovieSkeleton = {
  id: "leg",
  bones: [
    { bone: "hips", parent: null, rest: at(0, 1, 0), constraint: null },
    { bone: "leftUpperLeg", parent: "hips", rest: at(0.1, -0.5, 0), constraint: null },
    { bone: "leftLowerLeg", parent: "leftUpperLeg", rest: at(0, -0.25, 0), constraint: null },
    { bone: "leftFoot", parent: "leftLowerLeg", rest: at(0, -0.25, 0), constraint: null },
  ],
};

function key(time: number, y: number): IAutoMovieKeyframe {
  return {
    time,
    pose: { skeleton: LEG.id, root: at(0, y, 0), joints: [] },
    expression: null,
    easing: "linear",
    bezier: null,
  };
}

const DIP: IAutoMovieMotion = makeMotion([key(0, 0), key(0.5, -0.2), key(1, 0)], 1);
const STILL: IAutoMovieMotion = makeMotion([key(0, 0), key(1, 0)], 1);

function warnings(validation: IAutoMovieConstraintValidation): IAutoMovieConstraintViolation[] {
  return [...(validation.warnings ?? [])];
}

describe("validateGroundContact", (): void => {
  test("a foot dipping through the ground warns at each sunk sample with its depth", (): void => {
    const found = warnings(validateGroundContact({ motion: DIP, skeleton: LEG, sampleRate: 4 }));
    assert.deepEqual(
      found.map(({ kind, path }) => [kind, path]),
      [
        ["physics", "$input.samples[1].leftFoot.worldPosition.y"],
        ["physics", "$input.samples[2].leftFoot.worldPosition.y"],
        ["physics", "$input.samples[3].leftFoot.worldPosition.y"],
      ],
    );
    assert.ok(Math.abs((found[1]?.overshoot ?? 0) - 0.2) < 1e-9);
  });

  test("a declared physics intent or a tolerance deeper than the graze is clean", (): void => {
    assert.deepEqual(validateGroundContact({ motion: DIP, skeleton: LEG, sampleRate: 4, physicsIntent: "phasing" }), { success: true, value: null });
    assert.deepEqual(
      validateGroundContact({
        motion: makeMotion([key(0, 0), key(0.5, -0.02), key(1, 0)], 1),
        skeleton: LEG,
        footBones: ["leftFoot"],
        tolerance: 0.03,
      }),
      { success: true, value: null },
    );
  });

  test("a raised or sloped ground is read under the foot", (): void => {
    assert.deepEqual(
      warnings(validateGroundContact({ motion: STILL, skeleton: LEG, footBones: ["leftFoot"], groundY: 0.1, sampleRate: 1, path: "$motion" })).map(
        ({ path }) => path,
      ),
      ["$motion.samples[0].leftFoot.worldPosition.y", "$motion.samples[1].leftFoot.worldPosition.y"],
    );
    assert.deepEqual(
      validateGroundContact({ motion: STILL, skeleton: LEG, footBones: ["leftFoot"], groundY: (x: number): number => x - 0.2, sampleRate: 1 }),
      { success: true, value: null },
    );
  });

  test("a capsule sunk past its radius warns at its deepest endpoint", (): void => {
    const found = warnings(
      validateGroundContact({
        motion: STILL,
        skeleton: LEG,
        footBones: [],
        capsules: [{ from: "hips", to: "leftLowerLeg", radius: 0.6 }],
        sampleRate: 1,
      }),
    );
    assert.deepEqual(found.map(({ path }) => path), ["$input.samples[0].capsules[0].lowestY", "$input.samples[1].capsules[0].lowestY"]);
    assert.ok(Math.abs((found[0]?.overshoot ?? 0) - 0.35) < 1e-9);
  });

  test("a zero or unbounded sample rate is one range finding, not a sweep", (): void => {
    for (const sampleRate of [0, Infinity]) {
      const result = validateGroundContact({ motion: DIP, skeleton: LEG, sampleRate });
      assert.deepEqual(result.success ? [] : result.errors.map(({ kind, path }) => [kind, path]), [["range", "$input.sampleRate"]]);
    }
  });
});
