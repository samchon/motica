/**
 * A pendulum made ready to sample: the frequency, the elliptic parameter and
 * its quarter period, computed once.
 */
export interface IPreparedMotionPendulum {
  /** The swing's amplitude from rest, radians, signed. */
  amplitude: number;

  /** `ω`, radians per second. */
  omega: number;

  /** `k = sin(θ0 / 2)`, signed with the release. */
  k: number;

  /**
   * `k' = cos(θ0 / 2)`, positive.
   *
   * @exclusiveMinimum 0
   */
  complement: number;

  /** `m = k^2`. */
  parameter: number;

  /** `K(m)`. */
  quarter: number;
}
