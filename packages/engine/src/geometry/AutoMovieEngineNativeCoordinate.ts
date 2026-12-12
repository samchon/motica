import type {
  IAutoMovieGeometryError,
  IAutoMovieLoftViewRead,
  IAutoMovieNativeCoordinate,
  IAutoMovieResult,
} from "@automovie/interface";

import { locateNativeCoordinate } from "../internal/native-coordinate/locateNativeCoordinate";

/**
 * Locate an original native coordinate on one declared monotone half profile.
 *
 * Positive rational conic weights and ordered G2 control coordinates make each
 * quarter monotone in each local coordinate in real arithmetic. Selecting the
 * sign of the other coordinate joins the two quarters of one unique half;
 * support extrema are explicit endpoint cases, not regular inverse jets.
 * Numeric native preparation/query failures remain observable. This Point0
 * inverse supplies no physical/station derivative or global float certificate.
 */
export namespace AutoMovieEngineNativeCoordinate {
  /**
   * Solve local x (component0) or z (component1) on a positive/negative
   * other-coordinate half. A residual within32eps*max(1,input extents,target)
   * is the numeric acceptance criterion, not an enclosure proof for every
   * floating-point implementation.
   */
  export function locate(
    inputs: IAutoMovieLoftViewRead.IValues,
    component: 0 | 1,
    half: 1 | -1,
    target: number,
  ): IAutoMovieResult<
    IAutoMovieNativeCoordinate.IResult,
    IAutoMovieGeometryError,
    IAutoMovieNativeCoordinate.IResult | null
  > {
    return locateNativeCoordinate(inputs, component, half, target);
  }
}
