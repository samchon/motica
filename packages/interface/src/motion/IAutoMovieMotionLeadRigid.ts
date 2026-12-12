import type { IAutoMovieMotionSlot } from "./IAutoMovieMotionSlot";

/**
 * Handles fixed to the entity. Their midpoint is carried with the holder's
 * hands and the root heads along its velocity, rolling without slip; a
 * castor-wheeled entity trails by the tractrix of `trail`, and `pitch` names
 * a revolute joint set from the handles' height, as a wheelbarrow tips about
 * its axle.
 */
export interface IAutoMovieMotionLeadRigid {
  /** The variant. */
  type: "rigid";

  /**
   * The hands' claims on the handles (role `grip`, custody `entity`), at
   * least one.
   */
  claims: IAutoMovieMotionSlot.IClaim[];

  /**
   * The castor trail, metres, positive; a fixed axle when absent.
   *
   * @exclusiveMinimum 0
   */
  trail?: number;

  /** The link whose revolute joint the handles' height sets; none when absent. */
  pitch?: string;
}
