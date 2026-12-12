import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineRomTolerance,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type { IAutoMovieHumanLimbGoal, IAutoMovieMotionHumanPosture } from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { pullTurn } from "./prepare-wardrobe-foot/pullTurn";
import { prepareWardrobeFootHeldArm } from "./prepareWardrobeFootHeldArm";

/**
 * A material gate can force a different wrist twist and retain the contact.
 *
 * @evidence contracts/development/testing.md#behavioral-verification Uses the rig's ordinary arm fitting and rejects the entered attitude during candidate admission.
 * @evidence contracts/development/testing.md#independent-expectations The admitted wrist stays on the same point and turns within the authored degree sector.
 */
test("finds a turn and elbow swivel when the entered wrist twist is blocked", async () => {
  const body = await humanFixtureBody("m-average");
  const stood = motionActionContext(body, {});
  const posture: IAutoMovieMotionHumanPosture = {
    ...stood.entry.posture,
    joints: {
      ...stood.entry.posture.joints,
      rightUpperArm: [0, 40, 0],
      rightLowerArm: [55, 0, 0],
    },
    limbs: { ...stood.entry.posture.limbs },
  };
  delete posture.limbs.rightArm;
  const entry = motionActionContext(body, {}, { posture }).entry;
  const readWrist = preparePoseBones(body, ["rightHand"]);
  const index = AutoMovieEngineBoneIndex.rightHand;
  const wrist = readWrist(entry.pose)[index]!;
  const elbow: NonNullable<ReturnType<typeof readWrist>[number]> = preparePoseBones(body, ["rightLowerArm"])(entry.pose)[AutoMovieEngineBoneIndex.rightLowerArm]!;
  const contact = { x: 0, y: 0, z: 0 };
  const normal = { x: 0, y: 0, z: 1 };
  const goal: IAutoMovieHumanLimbGoal = {
    point: wrist.worldPosition,
    rotation: wrist.worldRotation,
    bend: elbow.worldPosition,
    contact,
    freedom: { type: "slab", normal, turn: { from: -40, to: 40 } },
  };
  const angle = (pose: typeof entry.pose): number =>
    pullTurn(wrist.worldRotation, readWrist(pose)[index]!.worldRotation, normal);
  const admitted = prepareWardrobeFootHeldArm(body, "right")(
    entry.pose, goal, undefined, (pose) => Math.abs(angle(pose)) > 12,
  );
  assert.ok(admitted);
  const turned = Math.abs(angle(admitted.pose));
  assert.ok(12 < turned && turned <= 40 + AutoMovieEngineRomTolerance);
  assert.ok(AutoMovieEngineVector3.distance(admitted.wrist.point, goal.point) <= AutoMovieEngineFilmTolerance.SITE);
});
