import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieRecoveryError } from "../errors/IAutoMovieRecoveryError";
import type { IAutoMovieRegisteredConicArc } from "./IAutoMovieRegisteredConicArc";

/**
 * Work limits and results for planar conic fitting in millimetres. Each arc
 * uses endpoint weights of one and a positive middle weight. Collinear controls
 * with a middle weight of one represent a line.
 */
export namespace IAutoMovieConicApproximation {
  /** Required sampled fit tolerance and subdivision limits. */
  export interface IOptions {
    /** Requested sampled geometric tolerance, in millimetres. */
    toleranceMm: number;

    /** Maximum accepted and unresolved leaf intervals in the resulting net. */
    maximumArcs: number;

    /** Maximum bisection depth per supplied source interval. */
    maximumDepth: number;
  }

  /** Fit coverage, measurements and findings for the supplied source intervals. */
  export type IResult = IAutoMovieResult<IValue, IAutoMovieRecoveryError>;

  /** The fit coverage and measurements returned by an attempted fit. */
  export interface IValue {
    /** Algorithm or adaptation that attempted the fit. */
    readonly method: string;

    /** Number of source evaluation and derivative calls. */
    readonly queries: number;

    /** Complete, partial, or no available fit coverage of the source intervals. */
    readonly coverage: "complete" | "partial" | "unavailable";

    /** Admitted arc coefficients in source interval order. */
    readonly arcs: readonly IAutoMovieRegisteredConicArc[];

    /** Maximum sampled error in millimetres, or null when no arc was admitted. */
    readonly maximumSampleErrorMm: number | null;

    /** Whether the method proved a continuous error bound. */
    readonly certified: boolean;
  }
}
