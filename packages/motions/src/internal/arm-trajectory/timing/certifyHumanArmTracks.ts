import type {
  IAutoMovieMotionHumanArmGeometry,
  IAutoMovieMotionHumanArmTrajectory,
} from "@automovie/interface";

import { prepareEncodeHumanArm } from "../../arm-placement/prepareEncodeHumanArm";
import { HUMAN_ARM_TRAJECTORY_TOLERANCE } from "../../body-kinematics/HUMAN_ARM_TRAJECTORY_TOLERANCE";
import type { IContext as IHumanArmTrajectoryModelContext } from "../human-arm-trajectory-model/IContext";
import { prepareRanged as humanArmTrajectoryModelPrepareRanged } from "../human-arm-trajectory-model/prepareRanged";
import { prepareHumanArmTrajectoryEvaluate } from "../solver/prepareHumanArmTrajectoryEvaluate";
import type {
  IHumanArmTrajectoryKnotRates,
} from "./IHumanArmTrajectoryKnotRates";
import {
  prepareBoundedHumanArmKnotRates,
} from "./prepareBoundedHumanArmKnotRates";
import { prepareHumanArmTrajectoryPlayback } from "./prepareHumanArmTrajectoryPlayback";

/**
 * Read independently prepared arms as one trajectory on its original frame
 * grid.
 * Parameter context: The complete coupled context, including its pace and swept
 * pairs.
 * Parameter tracks: Each candidate arm's clinical-angle reader in context order.
 * Returns: The coupled interpolant when it meets the full model.
 */
export function certifyHumanArmTracks(
  context: IHumanArmTrajectoryModelContext,
  tracks: readonly IAutoMovieMotionHumanArmTrajectory.Trajectory[],
): IAutoMovieMotionHumanArmTrajectory.Trajectory[] | undefined {
  const ranged: readonly ReturnType<
    typeof humanArmTrajectoryModelPrepareRanged
  >[] = context.setups.map(
    (
      _: IAutoMovieMotionHumanArmGeometry.ISetup,
      arm: number,
    ): ReturnType<typeof humanArmTrajectoryModelPrepareRanged> =>
      humanArmTrajectoryModelPrepareRanged(context, arm),
  );
  const encode: readonly ReturnType<typeof prepareEncodeHumanArm>[] =
    context.setups.map(
      (
        setup: IAutoMovieMotionHumanArmGeometry.ISetup,
      ): ReturnType<typeof prepareEncodeHumanArm> =>
        prepareEncodeHumanArm(setup),
    );
  const evaluate: ReturnType<typeof prepareHumanArmTrajectoryEvaluate> =
    prepareHumanArmTrajectoryEvaluate(context);
  const coordinates: number[][][] = tracks.map(
    (track, arm): number[][] =>
      context.times.map((t, index): number[] =>
        index === 0
          ? [...context.rest[arm]!]
          : index === context.n - 1 && !context.open
            ? [...context.back[arm]!]
            : ranged[arm]!(encode[arm]!(track(t))),
      ),
  );
  if (evaluate(coordinates).worst.value > HUMAN_ARM_TRAJECTORY_TOLERANCE)
    return undefined;
  const rates: IHumanArmTrajectoryKnotRates = prepareBoundedHumanArmKnotRates(context)(coordinates);
  return tracks.map((_, arm) =>
    prepareHumanArmTrajectoryPlayback(context.setups, context.times, coordinates, arm, rates),
  );
}
