import type {
  IAutoMovieRecoveryMeshIncidencePreparation,
  IAutoMovieRecoveryScalarIndex,
  IAutoMovieRecoverySlabObservation,
  IAutoMovieRecoverySlabPair,
  IAutoMovieRecoverySourceLineage,
} from "..";
import type { AutoMovieRecoveryBudgetCallback } from "./AutoMovieRecoveryBudgetCallback";

/** Callable source observation of requested physical slabs between known cuts. */

export namespace IAutoMovieRecoverySourceSlabsObservation {
  /**
   * Input `input` of the operation: Observe requested source slabs using
   * prepared source incidence, finite physical heights and prior exact cut
   * publications.
   */
  export interface IInput {
    /**
     * Prepared original source mesh, canonical incidence and supporting face
     * indices.
     */
    prepared: IAutoMovieRecoveryMeshIncidencePreparation.IResult;

    /** Finite original-vertex heights in registered millimetres. */
    heights: readonly number[];

    /** Unit cutting normal defining the scalar coordinates. */
    axis: [number, number, number];

    /**
     * Whether exact-coordinate aliases own the clipped region's incidence
     * identities.
     */
    exactCoordinateAliases: boolean;

    /**
     * Scalar source index shared by the interval and its individual boundary
     * cuts.
     */
    index: IAutoMovieRecoveryScalarIndex.ICreateResult;

    /** Requested increasing millimetre bounds in caller pair order. */
    pairs: readonly IAutoMovieRecoverySlabPair[];

    /** Physical stations available as observed cut addresses. */
    sectionCoordinatesMm: readonly number[];

    /**
     * Contour publications with original exact cut-emitting triangle addresses
     * at each endpoint.
     */
    publications: readonly IAutoMovieRecoverySourceLineage[];

    /** Optional synchronous check called before a slab is observed. */
    checkpoint?: AutoMovieRecoveryBudgetCallback.Checkpoint;

    /** Optional synchronous observer called with the completed slab record. */
    observe?: (record: IAutoMovieRecoverySlabObservation) => AutoMovieRecoveryBudgetCallback.ICheckpointStatus;
  }
}
