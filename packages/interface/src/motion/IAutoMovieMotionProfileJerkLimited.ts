/**
 * A rest-to-rest move under rate, acceleration and jerk caps: the
 * seven-segment double-S profile (Biagiotti and Melchiorri, Trajectory
 * Planning for Automatic Machines and Robots, Springer 2008, section 3.4),
 * the S-curve an elevator car drives between floors. Its acceleration is
 * continuous; its end follows from the distance and the caps.
 */
export interface IAutoMovieMotionProfileJerkLimited {
  /** The discriminator. */
  type: "jerk-limited";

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

  /**
   * The greatest jerk, the joint's unit per second cubed, positive.
   *
   * @exclusiveMinimum 0
   */
  jerk: number;
}
