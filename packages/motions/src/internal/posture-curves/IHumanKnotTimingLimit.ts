/**
 * A box on every coordinate's rate and acceleration (`parametrizeHumanKnots`).
 */
export interface IHumanKnotTimingLimit {
  /**
   * The greatest rate of each coordinate, units per second, positive.
   *
   * @exclusiveMinimum 0
   */
  velocity: number;

  /**
   * The greatest acceleration of each coordinate, units per second squared,
   * positive.
   *
   * @exclusiveMinimum 0
   */
  acceleration: number;
}
