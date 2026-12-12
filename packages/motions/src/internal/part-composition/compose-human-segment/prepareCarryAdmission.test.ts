import assert from "node:assert/strict";
import { beforeAll, describe, test } from "vitest";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type { IAutoMoviePose, IAutoMovieVector3 } from "@automovie/interface";

import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { HUMAN_ARM_TRAJECTORY_TOLERANCE } from "../../body-kinematics/HUMAN_ARM_TRAJECTORY_TOLERANCE";
import { preparePoseBones } from "../../body-kinematics/preparePoseBones";
import { prepareCarryAdmission } from "./prepareCarryAdmission";

describe("prepareCarryAdmission", () => {
  const pose: IAutoMoviePose = { skeleton: "human", root: null, joints: [] };
  let position!: IAutoMovieVector3;
  let admit!: ReturnType<typeof prepareCarryAdmission>;
  beforeAll(async () => {
    const body = await humanFixtureBody("m-average");
    const bones = preparePoseBones(body, ["chest", "leftHand"])(pose);
    const chest = bones[AutoMovieEngineBoneIndex.chest]!;
    // The left hand where the pose leaves it, in the chest's frame.
    position = AutoMovieEngineQuaternion.rotateVector(
      AutoMovieEngineQuaternion.inverse(chest.worldRotation),
      AutoMovieEngineVector3.subtract(
        bones[AutoMovieEngineBoneIndex.leftHand]!.worldPosition,
        chest.worldPosition,
      ),
    );
    admit = prepareCarryAdmission(body, [
      { side: "left", carry: { frame: "chest" } },
      { side: "right" },
    ]);
  });

  test("admits a hand at its carried place", () => {
    assert.ok(admit("left", { frame: "chest", position }, pose).success);
  });

  test("admits a hand off its place by less than the arm's tolerance", () => {
    const off: number = (HUMAN_ARM_TRAJECTORY_TOLERANCE / 1000) * 0.5;
    assert.ok(admit("left", { frame: "chest", position: { ...position, x: position.x + off } }, pose).success);
  });

  test("refuses a hand off its place by more than the arm's tolerance", () => {
    const off: number = (HUMAN_ARM_TRAJECTORY_TOLERANCE / 1000) * 3;
    const result: ReturnType<typeof admit> =
      admit("left", { frame: "chest", position: { ...position, y: position.y - off } }, pose);
    assert.ok(!result.success);
    const error: typeof result.errors[number] = result.errors[0]!;
    assert.equal(error.kind, "reach");
    assert.equal(error.axis, "carry");
    assert.ok(typeof error.value === "number" &&
      Math.abs(error.value - HUMAN_ARM_TRAJECTORY_TOLERANCE * 3) < 1e-6);
  });
});
