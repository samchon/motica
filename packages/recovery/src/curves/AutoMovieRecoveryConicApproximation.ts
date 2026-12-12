import type {
  AutoMovieVector2Tuple,
  IAutoMovieConicApproximation,
  IAutoMovieCubicCriticalParameters,
  IAutoMovieCurveDomain,
  IAutoMovieGhoshConicApproximationBalance,
  IAutoMovieGhoshConicApproximationDisplacement,
  IAutoMoviePlanarCurveSource,
  IAutoMovieRegisteredConicArc,
} from "@automovie/interface";

import {
  approximateRecoveryConicsAhn,
} from "../internal/conic-approximation/approximateRecoveryConicsAhn";
import {
  approximateRecoveryConicsGhosh,
} from "../internal/conic-approximation/approximateRecoveryConicsGhosh";
import {
  balanceRecoveryGhoshApproximation,
} from "../internal/conic-approximation/balanceRecoveryGhoshApproximation";
import {
  crossRecoveryConicDirections,
} from "../internal/conic-approximation/crossRecoveryConicDirections";
import {
  displaceRecoveryGhoshApproximation,
} from "../internal/conic-approximation/displaceRecoveryGhoshApproximation";
import {
  evaluateRecoveryConic,
} from "../internal/conic-approximation/evaluateRecoveryConic";
import {
  findRecoveryCubicCriticalParameters,
} from "../internal/conic-approximation/findRecoveryCubicCriticalParameters";
import {
  measureRecoveryConicDistance,
} from "../internal/conic-approximation/measureRecoveryConicDistance";
import {
  validateRecoveryConicApproximation,
} from "../internal/conic-approximation/validateRecoveryConicApproximation";

/** Fits positive-weight planar rational quadratics to registered source curves. */
export namespace AutoMovieRecoveryConicApproximation {
  /**
   * Finds interior stationary and curvature events of a planar Bernstein cubic.
   *
   * Parameters are normalized to [0, 1]. Distinct close roots keep their
   * identities.
   */
  export function cubicCriticalParameters(
    controls: IAutoMovieCubicCriticalParameters.IControls,
  ): IAutoMovieCubicCriticalParameters {
    return findRecoveryCubicCriticalParameters(controls);
  }

  /**
   * Evaluates saved positive-weight rational Bernstein controls in the
   * millimetre plane. Supply a normalized parameter in [0, 1]. The two endpoint
   * weights are one.
   */
  export function evaluate(
    arc: IAutoMovieRegisteredConicArc,
    u: number,
  ): Readonly<AutoMovieVector2Tuple> {
    return evaluateRecoveryConic(arc, u);
  }

  /**
   * Returns Euclidean distance in millimetres between two points in the same
   * planar frame.
   */
  export function distance(
    a: Readonly<AutoMovieVector2Tuple>,
    b: Readonly<AutoMovieVector2Tuple>,
  ): number {
    return measureRecoveryConicDistance(a, b);
  }

  /**
   * Returns the signed determinant of two planar vectors. Positive sign records
   * a counter-clockwise turn from the first vector to the second.
   */
  export function cross(
    a: Readonly<AutoMovieVector2Tuple>,
    b: Readonly<AutoMovieVector2Tuple>,
  ): number {
    return crossRecoveryConicDirections(a, b);
  }

  /**
   * Checks the source chart and work policy before sampling.
   *
   * Breaks must be strictly interior and tolerance positive in millimetres. Arc
   * and depth limits start at one, with depth capped at 52. Reports violations
   * in evaluation order.
   */
  export function validate(
    curve: IAutoMoviePlanarCurveSource,
    options: IAutoMovieConicApproximation.IOptions,
  ): string[] {
    return validateRecoveryConicApproximation(curve, options);
  }

  /**
   * Fits tangent-aligned conics by sampled radial displacement.
   *
   * Provide deterministic callbacks and both endpoint jets at breaks. May use a
   * line for a qualifying near-flat chart. Complete covers the sampled
   * criterion, while exhaustion records omitted intervals. Invalid admission or
   * callback failure returns no arcs.
   */
  export function approximateAhn(
    curve: IAutoMoviePlanarCurveSource,
    options: IAutoMovieConicApproximation.IOptions,
  ): IAutoMovieConicApproximation.IResult {
    return approximateRecoveryConicsAhn(curve, options);
  }

  /**
   * Fits bitangent conics by balancing sampled signed normal extrema.
   *
   * Use deterministic observations with explicit smooth-chart boundaries.
   * Qualifies held-out samples and may use a line on a collinear chart.
   * Qualified arcs survive unresolved intervals in a `partial` result. Callback
   * failure returns no arcs.
   */
  export function approximateGhosh(
    curve: IAutoMoviePlanarCurveSource,
    options: IAutoMovieConicApproximation.IOptions,
  ): IAutoMovieConicApproximation.IResult {
    return approximateRecoveryConicsGhosh(curve, options);
  }

  /**
   * Balances sampled normal displacement extrema within the weight bracket.
   *
   * The exchange limit bounds peak refinement. Displacement uses millimetres.
   * An invalid normal or unresolved exchange returns `undefined` .
   */
  export function balanceGhoshApproximation(
    sample: IAutoMovieGhoshConicApproximationBalance.Sample,
    domain: IAutoMovieCurveDomain,
    bounds: IAutoMovieGhoshConicApproximationBalance.IWeightBracket,
    maximumExchanges: number,
    roundoffMm: number,
  ): IAutoMovieGhoshConicApproximationBalance.IValue | undefined {
    return balanceRecoveryGhoshApproximation(
      sample,
      domain,
      bounds,
      maximumExchanges,
      roundoffMm,
    );
  }

  /**
   * Measures a unique normal intersection with a compactified bitangent conic.
   *
   * Use tangent-triangle coordinates and inverse-millimetre normal components.
   * Weight one selects the edge limit. A unique qualified root returns signed
   * millimetres. Invalid or multiple roots return `undefined` .
   */
  export function displaceGhoshApproximation(
    coordinate: IAutoMovieGhoshConicApproximationDisplacement.ICoordinate,
    rho: number,
  ): number | undefined {
    return displaceRecoveryGhoshApproximation(coordinate, rho);
  }
}
