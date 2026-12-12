import type { IAutoMovieConstraintError, IAutoMovieErrorRange, IAutoMovieMotionError } from "@automovie/interface";

/**
 * A plan refused, naming the field to change in the trajectory, cues or body.
 */
export interface ILeggedRefusal {
  /** The discriminator. */
  success: false;

  /**
   * The field at fault: `trajectory`, `trajectory.legs[k].reverse` for a backed leg a
   * table without a backward gait cannot take, `cues[k].gait`,
   * `cues[k].from`, `body.mass`, `body.tempo`, `body.withers`, `body.hip`,
   * `transition`, or `trajectory.speed` for a speed no gait of the table covers;
   * for `move`, also `entity` for an entity the engine does not admit,
   * `entity.effectors` for a limb no effector carries, `entity.rig` for a
   * chain link off a spherical joint or a chain with no parent, `neck` for a
   * missing, nonspherical or planted limb chain joint, and `tail` for a link
   * that cannot swing on its own branch or has no body centre to measure its
   * length by.
   */
  axis: string;

  /** The value found there. */
  value: unknown;

  /** The values accepted there, when a range states them; null otherwise. */
  feasible: IAutoMovieErrorRange | null;

  /** Why it is refused. */
  reason: string;

  /** What to change. */
  fix: string;

  /** Independent kernel findings found while admitting this authored field. */
  findings?: readonly (IAutoMovieConstraintError | IAutoMovieMotionError)[];
}
