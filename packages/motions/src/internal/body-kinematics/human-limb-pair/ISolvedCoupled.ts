import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import type { IHumanArmTrajectoryContextProblem } from "../../arm-trajectory/kinematics/IHumanArmTrajectoryContextProblem";
import type { Assessment as HumanLimbPairAssessment } from "./Assessment";
import type { IFitted as IHumanLimbPairFitted } from "./IFitted";

/**
 * A pair whose arms meet and whose own fits are not clear together: its solve
 * depends on the arms' order.
 */
export interface ISolvedCoupled {
  /**
   * Whether the arms meet and need the coupled solve.
   */
  coupled: true;

  /**
   * The still problem of both arms, listed right arm first.
   */
  problem: IHumanArmTrajectoryContextProblem;

  /**
   * Solve the pair: one arm refitted about the other, the right first, or the
   * optimiser on both.
   * Parameter assess: The caller's observation of the returned pair.
   * Returns: The pair fitted.
   */
  finish(assess?: HumanLimbPairAssessment): IAutoMovieResult<IHumanLimbPairFitted, IAutoMovieMotionError, null>;
}
