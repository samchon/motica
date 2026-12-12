import type { IAutoMovieMotionHumanArmAngles } from "@automovie/interface";

import type { IProblem as IHumanArmTrajectoryProblem } from "../arm-trajectory/human-arm-trajectory/IProblem";

/**
 * The waypoints, their cut and the problem.
 */
export interface IHumanArmPlannedProblemReaders {
  /**
   * Prepare the geometric stations used by the analytic lay and its fallback.
   * Returns: Their authored times, seconds.
   */
  waypoints: () => number[];

  /**
   * The problem over waypoints.
   * Parameter waypoints: The waypoints' times.
   * Parameter guess: Each arm's own fit at the hold's start, the optimiser's
   * seed's first start, once the laid trajectory is refused.
   * Returns: The problem.
   */
  problem: (
    waypoints: readonly number[],
    guess?: readonly IAutoMovieMotionHumanArmAngles.IAngles[],
  ) => IHumanArmTrajectoryProblem;
}
