import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanArmGeometry,
} from "@automovie/interface";

import { preparePlaceHumanArm } from "../../arm-placement/preparePlaceHumanArm";
import { HUMAN_ARM_TRAJECTORY_SKIN } from "../../body-kinematics/HUMAN_ARM_TRAJECTORY_SKIN";
import { HUMAN_ARM_TRAJECTORY_TOLERANCE } from "../../body-kinematics/HUMAN_ARM_TRAJECTORY_TOLERANCE";
import type { IContext as IHumanArmTrajectoryModelContext } from "../human-arm-trajectory-model/IContext";
import { prepareCrossing } from "../human-arm-trajectory-overlap/prepareCrossing";
import { prepareEmbedded } from "../human-arm-trajectory-overlap/prepareEmbedded";
import { prepareDeepest as humanArmTrajectoryPairsPrepareDeepest } from "../human-arm-trajectory-pairs/prepareDeepest";
import type { IProblem as IHumanArmTrajectoryProblem } from "../human-arm-trajectory/IProblem";
import { prepareNameArmTrajectoryPair } from "./prepareNameArmTrajectoryPair";
import { toHumanMotionError } from "../../human-refusal-diagnostics/toHumanMotionError";

/**
 * The refusal of a span whose fixed first instant, each arm's rest, lies inside
 * a body past what the admission allows: the reading the solve makes at every
 * inner waypoint (`HumanArmTrajectoryPairs`: each part's deepest probe, the
 * body's corners in the arm, the two arms in each other), made once at the
 * instant it never reads, since no solve moves it. A declared rest touches by
 * design and is not read. None where every rest is clear.
 *
 * Parameter c: The action's geometry on the trajectory's frame grid.
 * Parameter problem: The problem, for its arms' sides.
 * Returns: The refusal naming the first arm, pair and depth found; none where
 *   every rest is clear.
 */
export function readHumanArmRestInside(
  c: IHumanArmTrajectoryModelContext,
  problem: IHumanArmTrajectoryProblem,
): IAutoMovieMotionError | undefined {
  const at: string = c.times[0]!.toFixed(3);
  const namePair: ReturnType<typeof prepareNameArmTrajectoryPair> =
    prepareNameArmTrajectoryPair(c);
  const placed: IAutoMovieMotionHumanArmGeometry.IPlaced[] = c.rest.map(
    (rest: number[], a: number): IAutoMovieMotionHumanArmGeometry.IPlaced =>
      preparePlaceHumanArm(c.setups[a]!, true)(c.frames[a]![0]!)(rest),
  );
  function refuse(
    a: number,
    short: number,
    what: string,
  ): IAutoMovieMotionError {
    return toHumanMotionError({
      kind: "reach",
      axis: "region",
      value: short,
      feasible: null,
      reason: `the ${problem.arms[a]!.side} arm starts its trajectory from inside a body: ${what} at ${at} s, the trajectory's first instant, which no solve moves`,
      fix: "begin the trajectory with the arm clear of the body: end the stage or action before it clear, or plan it from where the arm is shown",
    });
  }
  for (let a: number = 0; a < placed.length; ++a) {
    for (const pair of humanArmTrajectoryPairsPrepareDeepest(c, a, 0)(0)(placed[a]!))
      if (!pair.rested && pair.short - HUMAN_ARM_TRAJECTORY_SKIN > HUMAN_ARM_TRAJECTORY_TOLERANCE)
        return refuse(
          a,
          pair.short,
          `${namePair(a, 0, pair.probe, pair.shape)} ${pair.short.toFixed(1)} mm deep`,
        );
    for (const pair of prepareEmbedded(c, a, 0)(0)(placed[a]!))
      if (!pair.rested && pair.short - HUMAN_ARM_TRAJECTORY_SKIN > HUMAN_ARM_TRAJECTORY_TOLERANCE)
        return refuse(
          a,
          pair.short,
          `the body's ${pair.bone} ${pair.short.toFixed(1)} mm inside the arm's ${pair.shape.bone}`,
        );
  }
  if (placed.length === 2)
    for (const pair of prepareCrossing(c, 0)(0)(placed[0]!, placed[1]!))
      if (!pair.rested && pair.short - HUMAN_ARM_TRAJECTORY_SKIN > HUMAN_ARM_TRAJECTORY_TOLERANCE)
        return refuse(
          pair.a,
          pair.short,
          `probe ${pair.probe} ${pair.short.toFixed(1)} mm inside the other arm's ${pair.bone}`,
        );
  return undefined;
}
