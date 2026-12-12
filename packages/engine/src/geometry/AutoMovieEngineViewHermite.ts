import type {
  IAutoMovieConstructionOutlineRange,
  IAutoMovieNaturalCubicSpline,
  IAutoMovieViewHermite,
  IAutoMovieViewPart,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import * as implementation from "../internal/curve/engineViewHermite";

/**
 * Explicit C2 source jets and sufficient scalar-range filtering of shared
 * quintic Hermite knot jets.
 */
export namespace AutoMovieEngineViewHermite {
  /**
   * Admit requested normalized source jets and an optional sufficient scalar
   * hull bound.
   */
  export function create(
    spline: IAutoMovieNaturalCubicSpline,
    knots: readonly IAutoMovieViewPart.IKnot[],
    range: IAutoMovieConstructionOutlineRange | undefined,
  ): IAutoMovieResult<IAutoMovieViewHermite.ICurve, IAutoMovieGeometryError, null> {
    return implementation.create(spline, knots, range);
  }

  /** Scalar value, with the endpoint tangent beyond the closed source knot span. */
  export function value(
    curve: IAutoMovieViewHermite.ICurve,
    x: number,
  ): number {
    return implementation.value(curve, x);
  }

  /** First/second derivatives in the selected source parameter. */
  export function derivative(
    curve: IAutoMovieViewHermite.ICurve,
    x: number,
  ): [number, number] {
    return implementation.derivative(curve, x);
  }

  /** Value and both parameter derivatives from one selected original span. */
  export function read(
    curve: IAutoMovieViewHermite.ICurve,
    x: number,
  ): [number, number, number] {
    return implementation.read(curve, x);
  }

  /** Additional isolated zero-slope parameters strictly inside each source span. */
  export function critical(curve: IAutoMovieViewHermite.ICurve): number[] {
    return implementation.critical(curve);
  }
}
