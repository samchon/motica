import type { IAutoMovieGhoshConicApproximationDisplacement } from "./IAutoMovieGhoshConicApproximationDisplacement";

/**
 * Balance a bitangent conic's signed normal extrema with numerical exchange.
 * Initial source nodes bracket witnessed displacement peaks. Golden-section
 * refinement locates each such peak between nodes, then its source coordinate
 * joins the coefficient bisection and the two signed lobes are rebalanced. This
 * implements the extrema/equioscillation criterion of Ghosh et al. (2007),
 * sections 3.2–3.3 and 6, without treating a fixed grid maximum as a supremum.
 * The result reports the compactified weight and maximum measured displacement.
 * Finite peak brackets still do not certify that an arbitrary callback has no
 * unwitnessed extrema; exhausted exchange or an invalid normal returns absent.
 * Source endpoints have displacement zero by exact endpoint interpolation.
 */

export namespace IAutoMovieGhoshConicApproximationBalance {
  /** Limits of the compactified weight search. */
  export interface IWeightBracket {
    /** Lower compactified weight bound. */
    readonly lower: number;

    /** Upper compactified weight bound. */
    readonly upper: number;
  }

  /** Refined weight and measured error from the balanced witnesses. */
  export interface IValue {
    /** Compactified weight on the selected branch. */
    readonly rho: number;

    /** Maximum measured normal displacement in millimetres. */
    readonly maximumSampleErrorMm: number;
  }

  /**
   * A deterministic source observation, cached per parameter for one call.
   *
   * @param t Source parameter within the balanced domain.
   * @returns The source point and unit normal in the endpoint tangent triangle,
   *   or `undefined` when no observation exists there, which leaves the balance
   *   absent.
   */
  export type Sample = (
    t: number,
  ) => IAutoMovieGhoshConicApproximationDisplacement.ICoordinate | undefined;
}
