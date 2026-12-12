import type { IAutoMovieMotionTrajectory } from "@automovie/interface";

import { MOTION_TRAJECTORY_TIMED_GAUSS } from "../internal/motion-path/timing/MOTION_TRAJECTORY_TIMED_GAUSS";
import { MOTION_TRAJECTORY_TIMED_PIECES } from "../internal/motion-path/timing/MOTION_TRAJECTORY_TIMED_PIECES";
import { planMotionTrajectoryLegs } from "../internal/motion-path/timing/planMotionTrajectoryLegs";
import { planTimedMotionTrajectory } from "../internal/motion-path/timing/planTimedMotionTrajectory";

/**
 * Where a moving entity goes and how fast, for any entity: the engine's owner
 * of `IAutoMovieMotionTrajectory`.
 *
 * A trajectory of legs lays its straights, circular turns and clothoids end to end
 * and drives them on the engine's speed profile: without speed marks, a
 * constant acceleration from the start speed to the cruising speed and a
 * constant braking to the end speed; with a mark at each leg's end, each leg
 * from the speed it starts at to its mark at the trajectory's rates, holding the
 * faster of the two, so a car brakes late into a slow corner. A jerk cap
 * averages that profile over the window its greatest acceleration step asks, so
 * acceleration ramps instead of stepping and the entity arrives that much
 * later, as jerk-limited trajectory generation does by a moving-average FIR
 * filter (Besset and Béarée 2017). A leg may climb at a constant grade, be
 * driven in reverse, and end in a pause at a stop. A timed trajectory passes
 * through points at stated seconds on a monotone-limited cubic Hermite path.
 * Both plan into the same `IPlan`, a pure function of film seconds.
 *
 * Curvature is piecewise constant on straights and turns, which is what lets a
 * steering angle, a lean or a crank be read from it in closed form, but it
 * jumps where they meet. A clothoid leg runs it linearly instead, and a
 * trajectory's `transition` inserts clothoids at every join where it would jump, so
 * whatever is read from the curvature stays continuous. A Bloss
 * easement (`easement: "bloss"`) runs it on `3t² − 2t³` of its share, so the
 * curvature's rate is continuous as well, 0 at both of its ends: a lean read
 * from the curvature then has a finite roll acceleration, which a two-wheeler's
 * countersteer needs. The plan publishes the jumps that remain (`steps`) and
 * the easements (`easements`) for a steering-rate admission. A trajectory that uses
 * neither clothoids nor a transition plans to the same states, bit for bit, as
 * the archetype trajectory it moved from, and a trajectory without Bloss easements
 * plans to the same states as before they existed.
 */
export namespace AutoMovieEngineMotionTrajectoryPlanner {
  /**
   * Plan a trajectory of legs.
   *
   * @param trajectory The trajectory.
   * @returns The plan or the authored defects: no leg; a length, radius, cruising
   *   speed or given rate that is not positive; a rate missing where the trajectory
   *   speeds up or slows; a turn of no angle; a negative speed; speed marks
   *   that do not give one per leg; `endSpeed` beside marks; a mark or end
   *   speed outside what its leg reaches from the speed before it (with the
   *   reachable range); a start speed above the cruising speed of a trajectory
   *   without marks; a pause that is not positive or falls where the entity
   *   does not stop; a transition that is not positive or takes more from a leg
   *   than its length (with the longest that fits); or a jerk cap that is not
   *   positive, on a trajectory that does not start and end at rest, or with a
   *   pause shorter than its ramp. Independent input defects are collected
   *   before attempting the dependent geometry and clock constraints.
   */
  export function plan(
    trajectory: IAutoMovieMotionTrajectory.ITrajectory,
  ): IAutoMovieMotionTrajectory.IResult {
    return planMotionTrajectoryLegs(trajectory);
  }

  /**
   * Plan a timed trajectory: it passes through every sample's point at its film
   * second, with continuous position and velocity. Equal consecutive points
   * hold at zero speed, and an interior hold must leave the way it arrived to
   * keep its facing.
   *
   * @param samples The samples, at least two, their seconds strictly
   *   increasing.
   * @returns The plan or the authored defects: fewer than two samples, seconds
   *   that do not increase, or an interior hold that would change the facing.
   */
  export function timed(
    samples: readonly IAutoMovieMotionTrajectory.ISample[],
  ): IAutoMovieMotionTrajectory.IResult {
    return planTimedMotionTrajectory(samples);
  }

  /**
   * The five-point Gauss-Legendre rule a timed trajectory measures its arc length
   * with, as nodes on [-1, 1] and weights: exact for polynomials to degree
   * nine. A reader that measures another curve along a timed trajectory's pieces,
   * such as a wheel's offset path, uses the same rule and `PIECES`, so its
   * lengths agree with the trajectory's.
   */
  export const GAUSS: readonly (readonly [number, number])[] =
    MOTION_TRAJECTORY_TIMED_GAUSS;

  /**
   * The pieces each interval of a timed trajectory is cut into for its arc-length
   * table and its bend scan.
   */
  export const PIECES: number = MOTION_TRAJECTORY_TIMED_PIECES;
}
