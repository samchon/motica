import type {
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionHumanArmPlanned,
  IAutoMovieMotionHumanBody,
} from "@automovie/interface";

import type { IHumanArmTrajectoryArm } from "./IHumanArmTrajectoryArm";
import type { IHumanArmTrajectoryAt } from "./IHumanArmTrajectoryAt";
import type { IProblem as IHumanArmTrajectoryProblem } from "./human-arm-trajectory/IProblem";

/*
 * An arm group's action laid without trajectory optimisation: kept when it
 * meets every bound a solved trajectory meets (`HumanArmTrajectory.admitted`),
 * else the optimiser's seed (`HumanArmTrajectory.solve`).
 *
 * On the frame grid of the span (and its `ready`, `relax` and knots, `grid`):
 *
 * - The hold: every arm's goal at the instant, each arm on the base the planner
 *   already solved (`fitHumanLimb`), the riding arm after the one it rides,
 *   on the pose that one placed: fitted at every frame, each continuing the
 *   frame before it (`IAutoMovieSwivelNear`), the first continuing the law's
 *   own fit of its goal where the law gives its seed (`hold`), or with no reach
 *   before it the arms the trajectory leaves from (their `rest`), so neither the
 *   branch nor the forearm's twist hops between two frames or away from the arm
 *   shown or chosen;
 * - The reach and the return: laid by the trajectory's own reader between the
 *   rest and the hold's arms, a blend in the optimiser's coordinates timed
 *   under the audit's speed bound (`HumanArmTrajectory.admitted` states it),
 *   which is what the optimiser's own solutions of a daily reach are, the
 *   clearance they add aside.
 *
 * Timing is the law's span: a trajectory the span is too short for is not admitted
 * and goes to the optimiser, whose refusal names the time needed.
 */

/**
 * What the planner lends the trajectory.
 */
export interface IHumanArmTrajectoryProps {
  /**
   * The body.
   */
  body: IAutoMovieMotionHumanBody;

  /**
   * The span's instants and knots, seconds.
   */
  span: IAutoMovieMotionHumanArmPlanned.ISpan;

  /**
   * The current duration divided by the law's original duration, for an
   * explicit replan.
   */
  tempo?: number;

  /**
   * Each arm's side, rest, return, the bone of another arm its grip rides and
   * the seed of the law's own fit of its hold's first goal, in the group's
   * order.
   */
  arms: readonly IHumanArmTrajectoryArm[];

  /**
   * The posture so far and its pose with the group's arms left out, at an
   * instant.
   */
  at: (t: number) => IHumanArmTrajectoryAt;

  /**
   * An arm's goal at an instant, as the plan perceives it.
   */
  aimed: (arm: number) => (t: number) => IAutoMovieHumanLimbGoal;

  /**
   * The trajectory problem on given waypoints, the optimiser's own.
   */
  problem: (times: readonly number[]) => IHumanArmTrajectoryProblem;

  /** Geometric stations and named events on the authored path. */
  waypoints: () => readonly number[];
}
