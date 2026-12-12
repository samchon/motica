import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieHumanLimbGoal, IAutoMovieMotionHumanPosture } from "@automovie/interface";

import { prepareGoal } from "./prepareGoal";

const left: IAutoMovieHumanLimbGoal = { point: { x: 0.2, y: 1, z: 0.3 }, bend: { x: 0.4, y: 1.1, z: 0 } };
const right: IAutoMovieHumanLimbGoal = { point: { x: -0.2, y: 1, z: 0.3 }, bend: { x: -0.4, y: 1.1, z: 0 } };

const base: IAutoMovieMotionHumanPosture = {
  root: { x: 0, y: 1, z: 0 },
  yaw: 0,
  pitch: 0,
  roll: 0,
  joints: {},
  limbs: {},
};

test("reads the named side's arm goal and never the other", () => {
  const posture: IAutoMovieMotionHumanPosture = {
    ...base,
    limbs: { leftArm: left, rightArm: right },
  };
  for (const side of ["left", "right"] as const) {
    const goal: ReturnType<ReturnType<typeof prepareGoal>> = prepareGoal(side)(posture);
    assert.equal(goal.success, true);
    assert.equal(goal.value, side === "left" ? left : right);
  }
});

test("refuses a posture that writes no goal for the named arm", () => {
  const posture: IAutoMovieMotionHumanPosture = {
    ...base,
    limbs: { leftArm: left },
  };
  const goal: ReturnType<ReturnType<typeof prepareGoal>> = prepareGoal("right")(posture);
  assert.equal(goal.success, false);
  assert.equal(goal.value, null);
  assert.equal(goal.errors[0]!.axis, "rightArm");
  assert.deepEqual(goal.errors[0]!.location?.point, posture.root);
});
