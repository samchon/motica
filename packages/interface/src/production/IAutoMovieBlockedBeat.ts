import type { IAutoMovieBlocking } from "../authoring/IAutoMovieBlocking";
import type { IAutoMovieBeatEndState } from "../harness/IAutoMovieBeatEndState";
import type { IAutoMovieConstraintError } from "../errors/IAutoMovieConstraintError";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";

/** A beat plan coherent with the script, staged world and timeline. */
export type IAutoMovieBlockedBeat = IAutoMovieResult<IAutoMovieBlockedBeat.IData, IAutoMovieConstraintError, null>;

export namespace IAutoMovieBlockedBeat {
  /** Validated inputs ready for performance. */
  export interface IData {
    /** The authored blocking plan. */
    blocking: IAutoMovieBlocking;

    /** Prior beat state used to resume the actors, or null for a first beat. */
    previous: IAutoMovieBeatEndState | null;
  }
}
