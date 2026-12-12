import type { IAutoMovieConstraintError } from "../errors/IAutoMovieConstraintError";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";

/** Admission of an authored articulation input. */
export namespace IAutoMovieAffordanceArticulation {
  /**
   * The independently driven coordinate, or a finding at the rejected link.
   *
   * The chain must be acyclic and every traversed coupling must explicitly
   * permit inverse inputs. A caller admitting a whole state must also check
   * that its inputs address distinct independent degrees.
   */
  export type IInput = IAutoMovieResult<ICoordinate, IError, null>;

  /** The independent degree and its admitted coordinate. */
  export interface ICoordinate {
    /** Stable affordance id of the independent articulation. */
    id: string;

    /** Travel in degrees for rotations or metres for linear joints. */
    travel: number;
  }

  /** An authored input rejected at a reference, range or coupling check. */
  export interface IError extends IAutoMovieConstraintError {
    /** Which operation failed while resolving the input. */
    readonly type: "reference" | "range" | "follower" | "inverse";

    /** Original input id for a reference failure, otherwise the rejecting link. */
    readonly id: string;

    /** Rejected travel at that link, in its articulation units. */
    readonly travel: number;

    /** Immediate upstream articulation for a coupling failure. */
    readonly leader?: string;
  }
}
