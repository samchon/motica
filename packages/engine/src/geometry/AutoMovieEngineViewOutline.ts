import type {
  IAutoMovieViewOutline,
  IAutoMovieViewPart,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import * as implementation from "../internal/curve/engineViewOutline";

/**
 * The scalar source shared by lofting, origin placement and inspection: a
 * default natural cubic or explicitly requested C2 quintic knot jets/range, in
 * station or a selected root-distance/angle parameter. A closing part supplies
 * its pole parameter by default and separately requires zero radial knots.
 *
 * This is the input curve, before section admission and coefficient
 * interpolation. A natural cubic can overshoot its knots; an admitted requested
 * range bounds only the scalar on its knot span. A moving world half-space and
 * equality with the final loft between layers are not asserted. A source
 * parameter endpoint may have a nonzero finite value while its station
 * derivatives diverge. Parameter derivatives remain available there; radial
 * zero belongs only to actual part closure.
 */
export namespace AutoMovieEngineViewOutline {
  /**
   * Prepare copied original knots with finite station, value and authored
   * derivatives. A refused source premise or nonrepresentable interpolation
   * returns its diagnostic.
   */
  export function create(
    outline: IAutoMovieViewPart.IOutline,
    ends: Readonly<IAutoMovieViewOutline.IEnds> | undefined = undefined,
  ): IAutoMovieViewOutline.IResult {
    return implementation.create(outline, ends);
  }

  /**
   * Isolated interior zero-slope stations of source spans, alongside every
   * named knot. Constant spans have no isolated roots. Natural cubic derivative
   * quadratics and requested quintic derivative quartics have separate
   * bounded-degree solvers; source parameters are inverted analytically, never
   * inferred from sections.
   */
  export function criticalStations(
    outline: IAutoMovieViewOutline.IOutline,
  ): number[] {
    return implementation.criticalStations(outline);
  }

  /**
   * Candidate support stations of slope_s+valueScale_source(s) on a closed
   * source subdomain.
   */
  export function supportStations(
    outline: IAutoMovieViewOutline.IOutline,
    slope: number,
    valueScale: number,
    domain: readonly [number, number],
  ): IAutoMovieResult<number[], IAutoMovieGeometryError, null> {
    return implementation.supportStations(outline, slope, valueScale, domain);
  }

  /**
   * Candidate stations for squared distance from the original scalar graph to a
   * fixed point in the same orthonormal chart and length units.
   */
  export function distanceStations(
    outline: IAutoMovieViewOutline.IOutline,
    targetStation: number,
    targetValue: number,
    domain: readonly [number, number],
  ): IAutoMovieResult<number[], IAutoMovieGeometryError, null> {
    return implementation.distanceStations(
      outline,
      targetStation,
      targetValue,
      domain,
    );
  }

  /**
   * Convert source units without changing the interpolation coordinate or
   * scalar meaning.
   */
  export function scale(
    outline: IAutoMovieViewPart.IOutline,
    stationScale: number,
    valueScale: number,
  ): IAutoMovieViewPart.IOutline {
    return implementation.scale(outline, stationScale, valueScale);
  }
}
