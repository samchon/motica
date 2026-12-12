/**
 * A run launched at a speed and braked evenly to rest, such as a gun's recoil
 * after its shot: `from + (to - from) u (2 - u)` with `u` the share of its `2
 * |to - from| / rate` seconds elapsed, so it leaves `from` at `rate` toward
 * `to` and stops there.
 */
export interface IAutoMovieMotionProfileBraked {
  /** The discriminator. */
  type: "braked";

  /** The value at and before `start`, in the joint's unit. */
  from: number;

  /** The value it comes to rest at, in the joint's unit. */
  to: number;

  /** The film second it is launched. */
  start: number;

  /**
   * The launch speed, the joint's unit per second, positive.
   *
   * @exclusiveMinimum 0
   */
  rate: number;
}
