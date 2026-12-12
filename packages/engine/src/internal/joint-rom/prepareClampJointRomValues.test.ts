import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieJointConstraint, IAutoMovieJointPose } from "@automovie/interface";

import { prepareClampJointRomValues } from "./prepareClampJointRomValues";
import { swingConeAngle } from "./swingConeAngle";

const BOX: IAutoMovieJointConstraint = {
  flexion: { min: 0, max: 120 },
  abduction: { min: -20, max: 40 },
  twist: { min: -30, max: 30 },
};

describe("prepareClampJointRomValues", () => {
  test("clamps each clinical axis into its box range", () => {
    assert.deepEqual(prepareClampJointRomValues("leftUpperArm", BOX)(150, -50, 10), {
      bone: "leftUpperArm",
      flexion: 120,
      abduction: -20,
      twist: 10,
    });
  });

  test("returns the input pose itself when nothing moves", () => {
    const input: IAutoMovieJointPose = { bone: "leftUpperArm", flexion: 30, abduction: 10, twist: null };
    assert.equal(prepareClampJointRomValues("leftUpperArm", BOX)(30, 10, null, input), input);
  });

  test("holds an immobile axis at zero and keeps an unset one unset", () => {
    const clamp = prepareClampJointRomValues("leftLowerArm", { ...BOX, abduction: null });
    assert.deepEqual(clamp(30, 15, null), { bone: "leftLowerArm", flexion: 30, abduction: 0, twist: null });
    assert.deepEqual(clamp(30, null, null), { bone: "leftLowerArm", flexion: 30, abduction: null, twist: null });
  });

  test("widens abduction with flexion toward its flexed maximum", () => {
    // Halfway to 90 degrees of flexion, the maximum rises from 40 halfway to 100: 70.
    const clamp = prepareClampJointRomValues("leftUpperArm", { ...BOX, abductionFlexed: { flexion: 90, max: 100 } });
    assert.equal(clamp(45, 90, null).abduction, 70);
    assert.equal(clamp(0, 90, null).abduction, 40);
    assert.equal(clamp(120, 120, null).abduction, 100);
  });

  test("raises the external-rotation ceiling with flexion and keeps internal rotation", () => {
    // Flexed 60 of 90 degrees, the ceiling rises from 45 two thirds of the way to 60: 55.
    const clamp = prepareClampJointRomValues("leftUpperLeg", {
      ...BOX,
      twist: { min: -45, max: 45 },
      twistFlexed: { flexion: 90, max: 60 },
    });
    assert.equal(clamp(60, 0, 70).twist, 55);
    assert.equal(clamp(0, 0, 70).twist, 45);
    assert.equal(clamp(90, 0, -70).twist, -45);
  });

  test("pulls flexion and abduction back along the line to the box's neutral until the swing fits the cone", () => {
    const clamp = prepareClampJointRomValues("leftUpperArm", {
      flexion: { min: -90, max: 90 },
      abduction: { min: -90, max: 90 },
      twist: null,
      swingDeg: 60,
    });
    // (40, 40) swings 2 acos(cos^2 20) = 55.9 degrees and stays.
    assert.deepEqual(clamp(40, 40, null), { bone: "leftUpperArm", flexion: 40, abduction: 40, twist: null });
    const pulled = clamp(60, 60, null);
    assert.equal(pulled.flexion, pulled.abduction);
    const swing: number = swingConeAngle(pulled.flexion!, pulled.abduction!);
    assert.ok(swing <= 60 && swing >= 59.9, `swing ${swing}`);
  });

  test("keeps a pose inside a swing-twist limit and projects one past it", () => {
    const clamp = prepareClampJointRomValues("leftUpperArm", { ...BOX, swingTwist: { twist: { min: -30, max: 30 }, reach: 60 } });
    // leftUpperArm neutral is abduction = 90 deg, so abduction = 40 deg is 50 deg from neutral (inside reach = 60 and BOX).
    const inside: IAutoMovieJointPose = { bone: "leftUpperArm", flexion: 0, abduction: 40, twist: 0 };
    assert.equal(clamp(0, 40, 0, inside), inside);
    const projected = clamp(150, 40, 0);
    assert.equal(projected.bone, "leftUpperArm");
    assert.ok(projected.flexion !== null && projected.flexion < 150);
  });
});
