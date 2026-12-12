import type { IAutoMovieResult, IAutoMovieTrajectoryIntegrationError } from "@automovie/interface";

import type { AutoMovieEngineMotionAirborneTakeoff } from "../../../motion/AutoMovieEngineMotionAirborneTakeoff";
import type { IPoint as IAirborneTakeoffTrialPoint } from "./IPoint";

/**
 * Trial evaluation and exact-point reuse within one unchanged solve.
 *
 * Defines actual optional-sensitivity evaluation, pure retargeting and
 * operation release. One evaluator owns one fixed physical history epoch; it
 * cannot accept a trajectory on the solver's behalf. Newton uses evaluate,
 * continuation reuses retarget, and the takeoff operation calls clear in
 * finally. Candidate reuse requires current exact numeric momentum and actual
 * derivative availability, without a public trusted-cache flag.
 */
export interface IOperation {
  /**
   * Integrate only the requested physical/tangent system, under the momentum
   * control only when judged, or reuse an exactly equal search point having
   * the required data.
   */
  evaluate(
    local: readonly number[],
    target: readonly number[],
    sensitive: boolean,
    current?: IAirborneTakeoffTrialPoint,
    rejected?: IAirborneTakeoffTrialPoint,
    judged?: boolean,
  ): IAutoMovieResult<
    IAirborneTakeoffTrialPoint,
    IAutoMovieTrajectoryIntegrationError,
    AutoMovieEngineMotionAirborneTakeoff.IIntegratingFlight
  >;
  /**
   * Change only the target subtracted from an unchanged physical endpoint.
   */
  retarget(point: IAirborneTakeoffTrialPoint, target: readonly number[]): IAirborneTakeoffTrialPoint;
  /**
   * Release any operation-owned temporal partition on success or failure.
   */
  clear(): void;
}
