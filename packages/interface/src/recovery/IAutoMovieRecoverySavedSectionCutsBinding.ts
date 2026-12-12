import type {
  IAutoMovieRecoveryMeshIncidencePreparation,
  IAutoMovieRecoverySavedSection,
} from "..";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieRecoveryError } from "../errors/IAutoMovieRecoveryError";
import type { AutoMovieRecoveryBudgetCallback } from "./AutoMovieRecoveryBudgetCallback";
import type { IAutoMovieMeshPlaneContour } from "./IAutoMovieMeshPlaneContour";
import type { IAutoMovieRecoverySlabs } from "./IAutoMovieRecoverySlabs";

/** Callable exact raw-cut binding for a caller-attested saved section. */

export namespace IAutoMovieRecoverySavedSectionCutsBinding {
  /**
   * Input `input` of the operation: Compare a complete saved lineage population
   * with one fresh raw section cut.
   */
  export interface IInput {
    /**
     * Caller-bound saved section and its complete raw contour publication
     * population.
     */
    saved: IAutoMovieRecoverySavedSection;

    /** Fresh raw cut with actual contour and exact emitting face evidence. */
    contours: IAutoMovieMeshPlaneContour[];

    /**
     * Prepared source geometry and original face incidence for recomputing
     * broad support.
     */
    prepared: IAutoMovieRecoveryMeshIncidencePreparation.IResult;

    /** Synchronous checkpoint called when comparing the raw contour records. */
    checkpoint: AutoMovieRecoveryBudgetCallback.Checkpoint;
  }

  /**
   * Result of the operation: Compare a complete saved lineage population with
   * one fresh raw section cut.
   */
  export type IResult = IAutoMovieResult<
    IAutoMovieRecoverySlabs["sections"][number] | null,
    IAutoMovieRecoveryError
  >;
}
