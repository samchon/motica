/**
 * A release onto a critically damped closer: `to + (from - to)(1 + ω τ) e^(-ω
 * τ)` with `ω = 2 π frequency` and `τ` the seconds since `start`. It leaves
 * `from` at rest and approaches `to` without overshoot, never reaching it
 * exactly, so its plan ends at infinity.
 */
export interface IAutoMovieMotionProfileDamped {
  /** The discriminator. */
  type: "damped";

  /** The value at and before `start`, in the joint's unit. */
  from: number;

  /** The value approached, in the joint's unit. */
  to: number;

  /** The film second the closer is released. */
  start: number;

  /**
   * The closer's natural frequency, hertz, positive.
   *
   * @exclusiveMinimum 0
   */
  frequency: number;
}
