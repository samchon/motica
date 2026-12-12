import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanSegment,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieVector3,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
} from "@automovie/interface";

import { HUMAN_ARM_TRAJECTORY_TOLERANCE } from "../../body-kinematics/HUMAN_ARM_TRAJECTORY_TOLERANCE";
import { HAND } from "./HAND";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Refuse a carried arm whose hand the fit leaves past the goal tolerance from
 * its place on its frame bone: MoveIt's `PositionConstraint::decide`
 * (moveit/moveit@fdb79acafb24, BSD-3-Clause,
 * moveit_core/kinematic_constraints/src/kinematic_constraint.cpp), with the
 * tolerance the arm's plan is solved to.
 */
export function admitCarry(
  side: AutoMovieHumanSide,
  carry: Pick<IAutoMovieMotionHumanSegment.ICarry, "frame" | "position">,
  bones: IAutoMovieResolvedBones,
  filmTime?: number,
): IAutoMovieResult<null, IAutoMovieMotionError> {
  const anchor: IAutoMovieResolvedBone =
    bones[AutoMovieEngineBoneIndex[carry.frame]]!;
  const hand: IAutoMovieVector3 = bones[AutoMovieEngineBoneIndex[HAND[side]]]!.worldPosition;
  const miss: number =
    AutoMovieEngineVector3.distance(
      hand,
      AutoMovieEngineVector3.add(
        anchor.worldPosition,
        AutoMovieEngineQuaternion.rotateVector(
          anchor.worldRotation,
          carry.position,
        ),
      ),
    ) * 1000;
  if (miss > HUMAN_ARM_TRAJECTORY_TOLERANCE)
    return refuseHumanMotion({
      kind: "reach",
      axis: "carry",
      value: miss,
      feasible: {
        kind: "range",
        minimum: 0,
        maximum: HUMAN_ARM_TRAJECTORY_TOLERANCE,
        unit: "mm",
      },
      reason: `the ${side} hand carrying its prop lies ${miss.toFixed(1)} mm off its carried place on the ${carry.frame}, past the ${HUMAN_ARM_TRAJECTORY_TOLERANCE} mm the arm's plan is solved to (MoveIt's PositionConstraint::decide)`,
      fix: "carry the prop where the arm can hold it through the later action, or let a later action take the hand",
    }, filmTime, hand);
  return { success: true, value: null };
}
