import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMoviePose,
  IAutoMovieResolvedBones,
  IAutoMovieSeededChainFit,
  IAutoMovieSwivelSeed,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { prepareFitHumanLimb } from "../arm-pose-planning/prepareFitHumanLimb";
import { prepareReadHumanLimbSeed } from "../body-kinematics/prepareReadHumanLimbSeed";
import { prepareResolveHumanPosture } from "../body-kinematics/prepareResolveHumanPosture";
import type { IHumanLimbPlaced } from "./IHumanLimbPlaced";
import { prepareHumanLimbAt } from "./prepareHumanLimbAt";

/** A millimetre, the goal tolerance an arm's plan is solved to. */
const REACH: number = 1e-3;

// Legacy test_motions_posture_limb_fit 3: an inverse round trip, the arm posed
// in closed form at the swivel and branch its searched fit chose lands on the
// same goal.
describe("prepareHumanLimbAt", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const standing: IAutoMovieMotionHumanPosture = {
    root: { x: 0, y: body.measure.hipHeight, z: 0 },
    yaw: 0,
    pitch: 0,
    roll: 0,
    joints: {},
    limbs: {},
  };
  const pose: IAutoMoviePose = prepareResolveHumanPosture(body)(standing).pose;
  function hand(of: IAutoMoviePose, side: "leftHand" | "rightHand"): IAutoMovieVector3 {
    return body.poseResolution.resolveMap(of)[AutoMovieEngineBoneIndex[side]]!.worldPosition;
  }
  const bones: IAutoMovieResolvedBones = body.poseResolution.resolveMap(pose);
  for (const [limb, side, lower] of [
    ["leftArm", "leftHand", "leftLowerArm"],
    ["rightArm", "rightHand", "rightLowerArm"],
  ] as const)
    test(`${limb}: posed at its fit's seed, the hand lands on the goal`, () => {
      const rest: IAutoMovieVector3 = bones[AutoMovieEngineBoneIndex[side]]!.worldPosition;
      const elbow: IAutoMovieVector3 = bones[AutoMovieEngineBoneIndex[lower]]!.worldPosition;
      const out: number = limb === "leftArm" ? 0.1 : -0.1;
      const goal: IAutoMovieHumanLimbGoal = {
        point: { x: rest.x, y: rest.y + 0.15, z: rest.z + 0.2 },
        bend: { x: elbow.x + out, y: elbow.y, z: elbow.z - 0.1 },
      };
      const fitted: IAutoMovieSeededChainFit = requireMotionValue(prepareFitHumanLimb(body, limb)(pose, goal, ["left", "right"]));
      const seed: IAutoMovieSwivelSeed | null = prepareReadHumanLimbSeed(body, limb)(fitted.pose);
      assert.notEqual(seed, null);
      const posed: IHumanLimbPlaced | null = prepareHumanLimbAt(body, limb)(pose, goal)(
        goal.point,
        seed!.swivel,
        seed!.branch,
      );
      assert.notEqual(posed, null);
      const at: IAutoMovieVector3 = hand(posed!.pose, side);
      assert.ok(Math.hypot(at.x - goal.point.x, at.y - goal.point.y, at.z - goal.point.z) <= REACH);
    });
});
