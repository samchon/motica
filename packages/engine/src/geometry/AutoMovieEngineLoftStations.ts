import type { IAutoMovieGeometryError, IAutoMovieLoftChain, IAutoMovieResult } from "@automovie/interface";

import * as implementation from "../internal/loft/engineLoftStations";

/**
 * Tessellation stations of a chain: where a face's grid rings stand.
 *
 * Every principal layer inside the range is a station, since it is a shape
 * event. Each remaining interval is split at its midpoint while the section
 * there departs from the straight band between the interval's end sections by
 * more than the chord tolerance at any probe phase, and both halves are
 * examined the same way. That departure is the error a flat band of triangles
 * makes there, so curved stretches refine and straight ones stay coarse;
 * `depth` bounds the recursion, so a pathological interval yields an explicit
 * coarse band instead of unbounded work.
 */
export namespace AutoMovieEngineLoftStations {
  /**
   * Forty-eight uniform phases define the sampled band criterion, not a bound
   * on unsampled phase error.
   */
  export const PROBES = implementation.PROBES;

  /**
   * Stations between two stations by recursive bisection.
   *
   * @param chain The chain.
   * @param from First station, mm.
   * @param to Last station, mm.
   * @param tolerance Largest departure of a band from its sections, mm.
   * @param depth Largest bisection depth.
   * @returns Increasing stations including both ends.
   */
  export function bisect(
    chain: IAutoMovieLoftChain,
    from: number,
    to: number,
    tolerance: number,
    depth: number = 8,
  ): IAutoMovieResult<number[], IAutoMovieGeometryError, null> {
    return implementation.bisect(chain, from, to, tolerance, depth);
  }
}
