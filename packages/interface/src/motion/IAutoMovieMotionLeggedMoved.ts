import type { IAutoMovieMotionEntityPlan } from "./IAutoMovieMotionEntityPlan";
import type { IAutoMovieMotionLegged } from "./IAutoMovieMotionLegged";

/** A moved entity. */
export interface IAutoMovieMotionLeggedMoved<
  Gait extends string = string,
  Effector extends string = string,
  Link extends string = string,
> {
  /** The footfall plan the movement keeps, as `plan` gives it. */
  footfalls: IAutoMovieMotionLegged.IPlan<Gait, Effector>;

  /**
   * The entity's movement: its pose at every film second, the footfall plan's
   * `stride` cycle, and the trajectory's instants with the footfalls'. It runs
   * from the trajectory's start until the last foot in the air lands.
   */
  plan: IAutoMovieMotionEntityPlan<Link>;
}
