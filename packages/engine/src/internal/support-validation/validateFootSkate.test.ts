import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieConstraintViolation,
  IAutoMovieFootContactWindow,
  IAutoMovieKeyframe,
  IAutoMovieMotion,
  IAutoMovieSkeleton,
  IAutoMovieTransform,
  IAutoMovieConstraintValidation,
} from "@automovie/interface";

import { makeMotion } from "../test/engine/makeMotion";
import { validateFootSkate } from "./validateFootSkate";

function at(x: number, y: number, z: number): IAutoMovieTransform {
  return {
    translation: { x, y, z },
    rotation: { x: 0, y: 0, z: 0, w: 1 },
    scale: { x: 1, y: 1, z: 1 },
  };
}

const LEG: IAutoMovieSkeleton = {
  id: "leg",
  bones: [
    { bone: "hips", parent: null, rest: at(0, 1, 0), constraint: null },
    { bone: "leftUpperLeg", parent: "hips", rest: at(0.1, -0.5, 0), constraint: null },
    { bone: "leftLowerLeg", parent: "leftUpperLeg", rest: at(0, -0.4, 0), constraint: null },
    { bone: "leftFoot", parent: "leftLowerLeg", rest: at(0, -0.1, 0), constraint: null },
    { bone: "rightFoot", parent: "rightLowerLeg", rest: at(0, -0.1, 0), constraint: null },
  ],
};

function key(time: number, x: number): IAutoMovieKeyframe {
  return {
    time,
    pose: { skeleton: LEG.id, root: at(x, 0, 0), joints: [] },
    expression: null,
    easing: "linear",
    bezier: null,
  };
}

/** The whole rig slides 0.2 m/s along x. */
const SLIDE: IAutoMovieMotion = makeMotion([key(0, 0), key(0.5, 0.1), key(1, 0.2)], 1);

function skate(contacts: IAutoMovieFootContactWindow[], extra: { sampleRate?: number; path?: string; physicsIntent?: string } = {}): IAutoMovieConstraintValidation {
  return validateFootSkate({ motion: SLIDE, skeleton: LEG, contacts, sampleRate: 2, ...extra });
}

function rows(validation: IAutoMovieConstraintValidation): IAutoMovieConstraintViolation[] {
  return [...(validation.success ? [] : validation.errors), ...(validation.warnings ?? [])];
}

describe("validateFootSkate", (): void => {
  test("a planted foot sliding past its limit warns per step with the excess speed", (): void => {
    const found = rows(skate([{ bone: "leftFoot", start: 0, end: 1, maxHorizontalSpeed: 0.05 }]));
    assert.deepEqual(
      found.map(({ kind, path }) => [kind, path]),
      [
        ["physics", "$input.contacts[0].samples[1].leftFoot.horizontalSpeed"],
        ["physics", "$input.contacts[0].samples[2].leftFoot.horizontalSpeed"],
      ],
    );
    assert.ok(Math.abs((found[0]?.overshoot ?? 0) - 0.15) < 1e-9);
  });

  test("a generous limit or a declared physics intent is clean", (): void => {
    assert.deepEqual(skate([{ bone: "leftFoot", start: 0, end: 1, maxHorizontalSpeed: 0.25 }]), { success: true, value: null });
    assert.deepEqual(skate([{ bone: "leftFoot", start: 0, end: 1, maxHorizontalSpeed: 0.05 }], { physicsIntent: "moonwalk" }), { success: true, value: null });
  });

  test("an undeclared or detached bone and a negative limit are refused", (): void => {
    assert.deepEqual(
      rows(
        skate(
          [
            { bone: "leftHand", start: 0, end: 1 },
            { bone: "rightFoot", start: 0, end: 1 },
            { bone: "leftFoot", start: 0, end: 1, maxHorizontalSpeed: -1 },
          ],
          { path: "$plan" },
        ),
      ).map(({ kind, path }) => [kind, path]),
      [
        ["type", "$plan.contacts[0].bone"],
        ["type", "$plan.contacts[1].bone"],
        ["range", "$plan.contacts[2].maxHorizontalSpeed"],
      ],
    );
  });

  test("an unbounded or negative rate is refused at the owner's path", (): void => {
    for (const sampleRate of [Infinity, -Infinity])
      assert.deepEqual(
        rows(skate([{ bone: "leftFoot", start: 0, end: 1 }], { sampleRate, path: "$rate" })).map(({ kind, path }) => [kind, path]),
        [["range", "$rate.sampleRate"]],
      );
  });

  test("each reversed or empty contact window has only its own temporal finding", (): void => {
    assert.deepEqual(
      rows(
        skate(
          [
            { bone: "leftFoot", start: 1, end: 0 },
            { bone: "leftFoot", start: 1, end: 1 },
          ],
          { path: "$clock" },
        ),
      ).map(({ kind, path }) => [kind, path]),
      [
        ["temporal", "$clock.contacts[0]"],
        ["temporal", "$clock.contacts[1]"],
      ],
    );
  });
});
