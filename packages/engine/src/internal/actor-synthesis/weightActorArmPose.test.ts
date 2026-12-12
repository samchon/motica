import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMoviePose } from "@automovie/interface";

import { weightActorArmPose } from "./weightActorArmPose";

const pose = {
  skeleton: "ignored",
  root: null,
  joints: [
    { bone: "leftUpperArm", flexion: 40, abduction: -10, twist: 4 },
    { bone: "leftLowerArm", flexion: 90, abduction: 0, twist: -8 },
  ],
} as IAutoMoviePose;

describe("weightActorArmPose", (): void => {
  test("scales every axis by the weight under the given skeleton", (): void => {
    assert.deepEqual(weightActorArmPose("rig", pose, 0.5), {
      skeleton: "rig",
      root: null,
      joints: [
        { bone: "leftUpperArm", flexion: 20, abduction: -5, twist: 2 },
        { bone: "leftLowerArm", flexion: 45, abduction: 0, twist: -4 },
      ],
    });
  });

  test("full weight reproduces the pose's axes", (): void => {
    assert.deepEqual(weightActorArmPose("rig", pose, 1).joints, pose.joints);
  });

  test("zero weight articulates nothing", (): void => {
    assert.deepEqual(weightActorArmPose("rig", pose, 0), { skeleton: "rig", root: null, joints: [] });
  });
});
