import type {
  IAutoMovieLoftChain,
  IAutoMovieSeamStation,
} from "@automovie/interface";

import { readGeometryFailureReason } from "../internal/geometry-result/readGeometryFailureReason";
import { readLoftSeamCurvatures } from "../internal/loft/loftSeamSpline/readLoftSeamCurvatures";
import { readLoftSeamSlopes } from "../internal/loft/loftSeamSpline/readLoftSeamSlopes";
import { continueSeamStations } from "../internal/seam-station/continueSeamStations";
import { copySeamStation } from "../internal/seam-station/copySeamStation";

/**
 * The station rule along a chain and the copy of a shared layer (rule J3).
 *
 * Ordinary chain coefficients follow the natural cubic spline through their
 * values at the layers: among all twice-differentiable functions through them,
 * the one of least `integral f''^2`, continuous in its second derivative at
 * every layer. Each layer carries the spline's first and second derivatives as
 * its `slopes` and `curvatures`, so its intervals take the quintic Hermite
 * rule, which reproduces the spline's cubic exactly and is C2 at every layer
 * whatever the derivatives a layer carries. Three-point slopes, as a horizontal
 * ring chain gives, leave the cubic spans meeting at a corner in curvature, a
 * line at every layer. Native scalar compatibility
 * rows, explicit pole-coordinate coefficients, complete endpoint owners and
 * actual-axis frame data keep their producer's station jets instead. Their
 * source records remain part of the chain's geometry and must remain immutable
 * with the principal values.
 *
 * A layer shared with another chain is the owner's: the neighbour copies the
 * owner's layer and its derivatives, signed into its own station direction
 * ({@link copy}), and keeps them through the solve.
 */
export namespace AutoMovieEngineSeamStation {
  /**
   * Second derivatives of the natural cubic spline through values at stations,
   * for every column at once (the tridiagonal system of continuous first
   * derivatives with zero second derivatives at both ends, solved by the Thomas
   * algorithm).
   *
   * @param t Strictly increasing stations, at least two.
   * @param values Values per station.
   * @returns Second derivatives per station.
   */
  export function curvatures(
    t: readonly number[],
    values: readonly (readonly number[])[],
  ): number[][] {
    return readLoftSeamCurvatures(t, values);
  }

  /**
   * First derivatives of the natural cubic spline at its stations, from its
   * second derivatives `M`: the derivative of the interval to the right of a
   * station, or of the last interval at the last station.
   *
   * @param t Strictly increasing stations, at least two.
   * @param values Values per station.
   * @param M Second derivatives from {@link curvatures}.
   */
  export function slopes(
    t: readonly number[],
    values: readonly (readonly number[])[],
    M: readonly (readonly number[])[] = curvatures(t, values),
  ): number[][] {
    return readLoftSeamSlopes(t, values, M);
  }

  /**
   * The copy of an owner's layer for a neighbour that shares it.
   *
   * A neighbour whose station runs the same way as the owner's at the ring (the
   * owner's top is its bottom) takes `factor` 1; one that runs the other way
   * (both chains end there, or both start) takes -1, which flips every first
   * derivative and leaves the second ones.
   *
   * @param owner The owner's layer, carrying its jets (curvatures and plane
   *   slopes).
   * @param factor Station direction of the neighbour relative to the owner, 1
   *   or -1.
   */
  export function copy(
    owner: IAutoMovieLoftChain.ILayer,
    factor: number,
  ): IAutoMovieSeamStation.ICopy {
    return copySeamStation(owner, factor);
  }

  /**
   * A chain made C2 along its stations by the natural spline of every
   * coefficient, its lift and, when every layer is framed, its plane.
   *
   * Layers named in `keep` are shared with an owner and keep the slopes and
   * curvatures they carry (their copies); their values enter the spline like
   * any other layer's. The section, plane and lift values are unchanged, so
   * every principal section stays where it was; only the shape between layers
   * becomes the spline's.
   *
   * @param chain Chain to solve; not modified.
   * @param keep Indices of layers whose derivatives are owned elsewhere.
   * @returns A copy whose layers carry slopes and curvatures (and plane jets
   *   when framed).
   */
  export function continuous(
    chain: IAutoMovieLoftChain,
    keep: readonly number[] = [],
  ): IAutoMovieLoftChain {
    const continued = continueSeamStations(chain, keep);
    if (!continued.success) throw new Error(readGeometryFailureReason(continued));
    return continued.value;
  }
}
