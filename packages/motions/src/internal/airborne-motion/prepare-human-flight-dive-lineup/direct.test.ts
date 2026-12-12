import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieMotionHumanPosture } from "@automovie/interface";


import { direct } from "./direct";
import { readMotionFinding } from "../../test/motions/readMotionFinding";
import { requireMotionValue } from "../../test/motions/requireMotionValue";

function posture(): IAutoMovieMotionHumanPosture {
  return { root: { x: 0, y: 2, z: 0 }, yaw: 0, pitch: 80, roll: 0, joints: { spine: [10, 0, 0] }, limbs: {} };
}

test("keeps a shape of direct joint angles with no rotation as it is", () => {
  const shape: IAutoMovieMotionHumanPosture = posture();
  assert.equal(requireMotionValue(direct(shape)), shape);
  const emptyGoals: IAutoMovieMotionHumanPosture = { ...posture(), limbs: { leftArm: undefined }, digits: {} };
  assert.equal(requireMotionValue(direct(emptyGoals)), emptyGoals);
});

function refused(result: ReturnType<typeof direct>): void {
  assert.equal(result.value, null);
  const error: ReturnType<typeof readMotionFinding> = readMotionFinding(result);
  assert.deepEqual([error.kind, error.axis, error.value], ["reach", "shape", "goal"]);
}

test("refuses a shape keyed by a limb or digit goal", () => {
  refused(direct({ ...posture(), limbs: { leftArm: { point: { x: 0, y: 2, z: 0.5 }, bend: { x: 0, y: -1, z: 0 } } } }));
  refused(direct({ ...posture(), digits: { leftIndex: { point: { x: 0, y: 2, z: 0.5 }, surface: "tip" } } }));
});
