import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanBend } from "../../../authoring/AutoMovieMotionHumanBend";
import { prepareOffset as humanHandPrepareOffset } from "../../hand-placement/human-hand/prepareOffset";
import { prepareWardrobeGripGoal } from "./prepareWardrobeGripGoal";

/**
 * Prepare the assignment of a grip target to one arm while preserving every
 * other part of the posture. A channel demand that leaves the arm out
 * (`trajectoryArmGoal`'s, while the arm is on its planned trajectory) takes
 * the posture as it is, with no elbow search for a goal no reader takes.
 * Parameter body: The body.
 * Parameter side: The arm.
 * Returns: The posture with the grip target on the arm.
 */
export function prepareWardrobeArmGrip(
  body: IAutoMovieMotionHumanBody,
  side: AutoMovieHumanSide,
): (
  posture: IAutoMovieMotionHumanPosture,
  target: IAutoMovieRigidTransform,
) => IAutoMovieMotionHumanPosture {
  const site: IAutoMovieVector3 = humanHandPrepareOffset(
    body,
    side,
    "grip",
  )().point;
  const goal: ReturnType<typeof prepareWardrobeGripGoal> = prepareWardrobeGripGoal(
    side,
    site,
  );
  const solve: AutoMovieMotionHumanBend.PresetReader =
    AutoMovieMotionHumanBend.prepareSolve({
      body,
      side,
      fallback: "hang",
    });
  return (
    posture: IAutoMovieMotionHumanPosture,
    target: IAutoMovieRigidTransform,
  ): IAutoMovieMotionHumanPosture => {
    const point: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      target.position,
      AutoMovieEngineQuaternion.rotateVector(target.rotation, site),
    );
    const bend: IAutoMovieVector3 = solve({
      posture,
      point,
      rotation: target.rotation,
    }).value;
    return goal(posture, point, target.rotation, bend);
  };
}
