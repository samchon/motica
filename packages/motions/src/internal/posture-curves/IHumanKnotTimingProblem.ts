import type { IHumanKnotTimingLimit } from "./IHumanKnotTimingLimit";

/**
 * One rest-to-rest piece to time (`parametrizeHumanKnots`).
 */
export interface IHumanKnotTimingProblem {
  /**
   * The piece's knots, two or more, consecutive knots distinct.
   */
  positions: readonly (readonly number[])[];

  /**
   * Each knot interval's limits, one fewer than the knots.
   */
  segments: readonly IHumanKnotTimingLimit[];

  /**
   * Each knot's own limits, tightening its intervals' at the knot; null where
   * the knot has none, all null when absent.
   */
  knots?: readonly (IHumanKnotTimingLimit | null)[];

  /**
   * The greatest error between the path and its chord over a grid interval,
   * in the coordinates' units (toppra's `maxErrThreshold`).
   */
  precision: number;

  /**
   * The greatest share of a limit a coordinate's rate or acceleration may
   * pass it by between gridpoints, positive: the grid is refined until the
   * method's own bound on that excess (`humanKnotTimingExcess`) is within it
   * on every interval above the resolution floor (`floorHumanKnotTiming`).
   *
   * @exclusiveMinimum 0
   */
  overshoot: number;
}
