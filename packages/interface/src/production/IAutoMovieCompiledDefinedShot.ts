import type { IAutoMovieBeatEndState } from "../harness/IAutoMovieBeatEndState";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieAuthoringDiagnostic } from "../errors/IAutoMovieAuthoringDiagnostic";
import type { IAutoMovieCompiledContractRealization } from "./IAutoMovieCompiledContractRealization";
import type { IAutoMovieShotPhysicsAdvice } from "./IAutoMovieShotPhysicsAdvice";
import type { IAutoMovieShotSourceOutput } from "./IAutoMovieShotSourceOutput";

/**
 * The registered shot's artifacts or errors from the first unsuccessful phase.
 *
 * Once the staged performance can be measured, a refusal can also retain the
 * source and its measured artifacts. Continuity retains only resolved actors.
 */
export type IAutoMovieCompiledDefinedShot = IAutoMovieResult<
  IAutoMovieCompiledDefinedShot.IData,
  IAutoMovieAuthoringDiagnostic,
  IAutoMovieCompiledDefinedShot.IPartialData | null
>;

export namespace IAutoMovieCompiledDefinedShot {
  /** Independently checked shot output and its boundary state. */
  export interface IData extends IPartialData {
    /** Opening and closing state for all staged actors. */
    continuity: IContinuity;
  }

  /** Artifacts retained when measurement or continuity refuses. */
  export interface IPartialData {
    /** Staged scene, performed shot and motion, and cloned source event samples. */
    source: IAutoMovieShotSourceOutput;

    /** Opening and closing state for resolved actors, or null if unavailable. */
    continuity: IContinuity | null;

    /** Measured outcomes against the registered shot contract. */
    realization: IAutoMovieCompiledContractRealization;

    /** The runtime's physics proposals and author decisions, cloned and unapplied. */
    advice: readonly IAutoMovieShotPhysicsAdvice[];
  }

  /** Continuity passed to and from the compiled shot. */
  export interface IContinuity {
    /** Shot-local time zero after resuming any previous beat. */
    opening: IAutoMovieBeatEndState;

    /** State at the exclusive end, available to the following beat. */
    closing: IAutoMovieBeatEndState;
  }
}
