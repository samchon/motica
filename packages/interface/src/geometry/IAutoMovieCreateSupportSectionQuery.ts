import type { IAutoMovieGeometryError } from "../errors/IAutoMovieGeometryError";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieSupportSectionVertex } from "./IAutoMovieSupportSectionVertex";

/** Preparation and reuse of fixed-direction convex section intersection. */
export namespace IAutoMovieCreateSupportSectionQuery {
  /**
   * Fixed oriented unit half-plane directions and minimum determinant magnitude
   * for reusable section queries.
   *
   * At query time the cached seed is admitted only after current inequalities
   * pass. If its reusable incidence cannot be established, the query enumerates
   * the prepared pairs. Scale admission can avoid precomputing every
   * coordinate, while uncertain arithmetic receives full preflight.
   */
  export interface IInput {
    /**
     * Ordered dense finite unit XZ normals surrounding a bounded chart.
     * Preparation copies them. Supply a bounded plane population.
     */
    normals: readonly (readonly [number, number])[];

    /**
     * Finite threshold strictly between zero and one. A feasible nonparallel
     * tight pair with smaller absolute determinant refuses.
     */
    minimumDirectionSine: number;
  }

  /**
   * Synchronous fixed-normal query taking one finite metre offset per normal
   * and returning a new counterclockwise polygon.
   *
   * Each call takes offsets in original direction order and reports a refusal
   * when the half-planes do not produce an admissible polygon.
   */
  export type Query = (
    offsets: readonly number[],
  ) => IAutoMovieResult<IAutoMovieSupportSectionVertex[], IAutoMovieGeometryError, null>;
}
