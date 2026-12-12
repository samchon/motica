import type {
  IAutoMovieMotionHumanArmAngles,
  IAutoMovieMotionHumanArmTrajectory,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanResolveHumanPosture,
  IAutoMovieSwivelSeed,
} from "@automovie/interface";

import type { TrajectoryHumanElbowPathLimb } from "./TrajectoryHumanElbowPathLimb";

/**
 * What a continued trajectory lays with `laid`: its instants, how it fits each
 * knot from the one before, and how a knot is read and laid on a planned
 * arm.
 */
export interface ITrajectoryHumanElbowPathTrajectory<Knot> {
  /**
   * The body.
   */
  body: IAutoMovieMotionHumanBody;

  /**
   * The trajectory's knots, seconds, ascending.
   */
  times: readonly number[];

  /**
   * The plan's instants, seconds.
   */
  instants: readonly number[];

  /**
   * The plan's posture, with the arms' goals, at a second.
   */
  posture(t: number): IAutoMovieMotionHumanPosture;

  /**
   * The first knot.
   */
  first(): Knot;

  /** Findings carried by a displayable knot before it can seed the next fit. */
  admission?(knot: Knot): IAutoMovieMotionHumanResolveHumanPosture.ISeeded["admission"];

  /**
   * A knot continuing the previous arm and its admitted swivel arc.
   */
  next(index: number, before: Knot): Knot;

  /**
   * The arm a knot shows.
   */
  arm(
    knot: Knot,
    index: number,
    limb: TrajectoryHumanElbowPathLimb,
  ): IAutoMovieMotionHumanArmAngles.IAngles;

  /**
   * The arm's seed a knot carries, which a planned stretch continues; none
   * when absent.
   */
  seed(
    knot: Knot,
    limb: TrajectoryHumanElbowPathLimb,
  ): IAutoMovieSwivelSeed | undefined;

  /**
   * A knot of a planned stretch: the arm placed as the plan plays it, the
   * other limbs continued from the knot before.
   */
  planned(
    index: number,
    before: Knot,
    limb: TrajectoryHumanElbowPathLimb,
    arm: IAutoMovieMotionHumanArmTrajectory.IPlayed,
  ): Knot;
}
