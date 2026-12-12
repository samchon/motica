/**
 * A rest-to-rest move as fast as a rate cap and an acceleration cap allow: a
 * constant acceleration up to the cap, a hold, and a constant braking onto
 * `to`, or a triangle that peaks below the cap on a short move. Its end
 * follows from the distance and the caps.
 */
export interface IAutoMovieMotionProfileTrapezoid {
  /** The discriminator. */
  type: "trapezoid";

  /** The value at and before `start`, in the joint's unit. */
  from: number;

  /** The value at and after the end, in the joint's unit. */
  to: number;

  /** The film second the move begins. */
  start: number;

  /**
   * The greatest rate, the joint's unit per second, positive.
   *
   * @exclusiveMinimum 0
   */
  rate: number;

  /**
   * The greatest acceleration and braking, the joint's unit per second
   * squared, positive.
   *
   * @exclusiveMinimum 0
   */
  acceleration: number;
}
