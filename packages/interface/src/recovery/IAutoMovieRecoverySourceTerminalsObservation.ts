import type { IAutoMovieRecoveryMeshIncidencePreparation } from "..";
import type { AutoMovieRecoveryBudgetCallback } from "./AutoMovieRecoveryBudgetCallback";

/**
 * Callable source terminal observation from physically registered closed-loop
 * seeds.
 */

export namespace IAutoMovieRecoverySourceTerminalsObservation {
  /**
   * Input `input` of the operation: Trace original face support toward
   * increasing scalar heights from each closed-loop seed.
   */
  export interface IInput {
    /**
     * Prepared registered source, canonical addresses and original face support
     * maps.
     */
    prepared: IAutoMovieRecoveryMeshIncidencePreparation.IResult;

    /** Signed scalar heights for original source vertices in millimetres. */
    heights: readonly number[];

    /** Unit cutting normal defining the positive traversal direction. */
    axis: [number, number, number];

    /** Closed-loop seeds with their original source-face support. */
    seeds: readonly IInputSeed[];

    /** Optional synchronous checkpoint invoked before observing a seed. */
    checkpoint?: AutoMovieRecoveryBudgetCallback.Checkpoint;
  }

  /** One element of `seeds` of `IInput`. */
  export interface IInputSeed {
    /** Original signed physical station of this seed in millimetres. */
    coordinateMm: number;

    /** Published closed-loop index in the seed's saved section. */
    loopIndex: number;

    /** Name of the selected saved closed cubic curve. */
    curveName: string;

    /** Original triangles supporting the selected closed source loop. */
    faces: ReadonlySet<number>;
  }
}
