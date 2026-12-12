import type { AutoMovieVector3Tuple, IAutoMovieGeometryError, IAutoMovieLoftChain, IAutoMovieLoftSectionNative, IAutoMovieResult } from "@automovie/interface";

import * as implementation from "../internal/loft/engineLoftPoint";

/** Value-only loft station samplers and the lazy single point reader. */
export namespace AutoMovieEngineLoftPoint {
  /**
   * World point of the chain at station s as a function of phase.
   *
   * The section, plane and lift of a station cost as much as the whole chain's
   * order, so a caller reading a station at many separate phases takes them
   * from here rather than through {@link AutoMovieEngineLoftChain.ring} one
   * phase at a time.
   *
   * @param chain Chain to evaluate.
   * @param s Station within the chain; world height for horizontal layers.
   */
  export function sampler(
    chain: IAutoMovieLoftChain,
    s: number,
  ): IAutoMovieResult<IAutoMovieLoftSectionNative.Reader<AutoMovieVector3Tuple>, IAutoMovieGeometryError, null> {
    return implementation.sampler(chain, s);
  }

  /**
   * One world point of the chain at station s and phase t, read directly: a
   * reader of many phases at one station takes {@link sampler} instead.
   *
   * @param chain Chain to evaluate.
   * @param s Station within the chain.
   * @param t Phase in radians.
   */
  export function point(
    chain: IAutoMovieLoftChain,
    s: number,
    t: number,
  ): IAutoMovieResult<AutoMovieVector3Tuple, IAutoMovieGeometryError, null> {
    return implementation.point(chain, s, t);
  }

  /** Actual world value and phase tangent without physical station2 admission. */
  export function phaseSampler(
    chain: IAutoMovieLoftChain,
    s: number,
  ): IAutoMovieLoftChain.IPhaseSamplerResult {
    return implementation.phaseSampler(chain, s);
  }
}
