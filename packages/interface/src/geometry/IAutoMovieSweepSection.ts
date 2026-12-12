import type { IAutoMovieSweepSectionBSpline } from "./IAutoMovieSweepSectionBSpline";
import type { IAutoMovieSweepSectionBezier } from "./IAutoMovieSweepSectionBezier";
import type { IAutoMovieSweepSectionPolygon } from "./IAutoMovieSweepSectionPolygon";
import type { IAutoMovieSweepSectionRadial } from "./IAutoMovieSweepSectionRadial";
import type { IAutoMovieSweepSectionSuperellipse } from "./IAutoMovieSweepSectionSuperellipse";

/**
 * Discriminated closed curve types for a local sweep section in metres.
 *
 * Direction correspondence needs a simple counterclockwise section admitting
 * one ray crossing at each direction. Parameter correspondence uses a curve's
 * own cyclic parameter and admits simple concave contours and holes.
 */
export type IAutoMovieSweepSection =
  | IAutoMovieSweepSectionSuperellipse
  | IAutoMovieSweepSectionBSpline
  | IAutoMovieSweepSectionBezier
  | IAutoMovieSweepSectionPolygon
  | IAutoMovieSweepSectionRadial;

/** Named closed-curve variants and local point records for sweep sections. */
export namespace IAutoMovieSweepSection {
  /** Four exponent values in counterclockwise superellipse quadrant order. */
  export interface IQuadrantExponents {
    /**
     * Finite exponent in [1, 20] for the positive X, positive Y quadrant.
     *
     * @minimum 1
     * @maximum 20
     */
    upperRight: number;

    /**
     * Finite exponent in [1, 20] for the negative X, positive Y quadrant.
     *
     * @minimum 1
     * @maximum 20
     */
    upperLeft: number;

    /**
     * Finite exponent in [1, 20] for the negative X, negative Y quadrant.
     *
     * @minimum 1
     * @maximum 20
     */
    lowerLeft: number;

    /**
     * Finite exponent in [1, 20] for the positive X, negative Y quadrant.
     *
     * @minimum 1
     * @maximum 20
     */
    lowerRight: number;
  }

  /**
   * One pair of local section coordinates measured from the spine point in
   * metres.
   */
  export interface IPoint {
    /** Metres along the section's first axis from the spine point. */
    x: number;

    /** Metres along the section's second axis from the spine point. */
    y: number;
  }
}
