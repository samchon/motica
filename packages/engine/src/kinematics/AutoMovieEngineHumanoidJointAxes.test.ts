import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { AutoMovieEngineQuaternion } from "../math/AutoMovieEngineQuaternion";
import { AutoMovieEngineVector3 } from "../math/AutoMovieEngineVector3";
import { AutoMovieEngineHumanoidJointAxes } from "./AutoMovieEngineHumanoidJointAxes";
import { AutoMovieEngineHumanoidRestFrame } from "../rom/AutoMovieEngineHumanoidRestFrame";
import { AutoMovieEngineKinematics } from "./AutoMovieEngineKinematics";

describe("canonical hip joint axes", () => {
  /**
   * @evidence contracts/development/testing.md#behavioral-verification Tests each public hip chart and its clinical rotation round trip at a seated key.
   * @evidence contracts/development/testing.md#independent-expectations The femur's axis must stay put under internal or external rotation, so its rest-axis vector gives a test independent of the angle reader.
   */
  test.each(["leftUpperLeg", "rightUpperLeg"] as const)("%s twists along the flexed femur", (bone) => {
    const axes = AutoMovieEngineHumanoidJointAxes[bone]!;
    const frame = AutoMovieEngineHumanoidRestFrame[bone];
    const rotate = AutoMovieEngineKinematics.prepareJointToQuaternion(axes, frame);
    const seated = { bone, flexion: 83.3, abduction: 20, twist: 55.2 };
    const crossed = rotate(seated);
    const untilted = rotate({ ...seated, twist: 0 });
    const femur = { x: 0, y: -1, z: 0 };
    assert.ok(AutoMovieEngineVector3.distance(
      AutoMovieEngineQuaternion.rotateVector(crossed, femur),
      AutoMovieEngineQuaternion.rotateVector(untilted, femur),
    ) <= 1e-12);
    const result = AutoMovieEngineKinematics.prepareDecomposeJointRotation(axes, frame)(crossed);
    for (const angle of ["flexion", "abduction", "twist"] as const)
      assert.ok(Math.abs(result[angle] - seated[angle]) <= 1e-9, angle);
  });
});
