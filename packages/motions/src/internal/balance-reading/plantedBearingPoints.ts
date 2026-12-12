import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IReading } from "../foot-support/IReading";

/**
 * Test a balance request against its fixed contacts.
 *
 * A leg fitted toward an unreachable target stops at its reach limit. Keep
 * the displayed sole's bearing shape but measure it around the requested
 * pivot so that a missed plant cannot move the support under the body.
 */
export function plantedBearingPoints(
  posture: IAutoMovieMotionHumanPosture,
  bones: IAutoMovieResolvedBones,
  feet: IReading,
  sides: readonly AutoMovieHumanSide[] = ["left", "right"],
): IAutoMovieVector3[] {
  return sides.flatMap((side: AutoMovieHumanSide): IAutoMovieVector3[] => {
    const points: IAutoMovieVector3[] = feet.base([side]);
    const goal: IAutoMovieHumanLimbGoal | undefined = posture.limbs[`${side}Leg`];
    if (!goal?.planted || goal.on !== undefined) return points;
    const foot: IAutoMovieResolvedBone = bones[AutoMovieEngineBoneIndex[`${side}Foot`]]!;
    let delta: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(goal.point, foot.worldPosition);
    if (goal.contact !== undefined && goal.rotation !== undefined)
      delta = AutoMovieEngineVector3.add(delta, AutoMovieEngineVector3.subtract(
        AutoMovieEngineQuaternion.rotateVector(goal.rotation, goal.contact),
        AutoMovieEngineQuaternion.rotateVector(foot.worldRotation, goal.contact),
      ));
    return points.map((point: IAutoMovieVector3): IAutoMovieVector3 =>
      AutoMovieEngineVector3.add(point, delta),
    );
  });
}
