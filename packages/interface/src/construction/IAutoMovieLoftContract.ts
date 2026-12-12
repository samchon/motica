import type { IAutoMovieGeometryError } from "../errors/IAutoMovieGeometryError";

/**
 * Loft construction diagnostics, and borrowed arrays branded by admission
 * checks.
 *
 * Each check returns its input array under a compile-time brand. It installs
 * no runtime property and does not freeze the array. The producer of a
 * diagnostic owns any rollback or fallback.
 */
export namespace IAutoMovieLoftContract {
  /**
   * A construction premise a producer could not establish. The producer names
   * the piece, construction level, condition and detail, and owns any recovery
   * or refusal.
   */
  export interface IDiagnostic {
    /** Identifier of the construction piece or operation that reports it. */
    producer: string;

    /**
     * Producer's construction-level ordinal. A view loft reports level 2 for
     * rejected view construction premises.
     */
    level: number;

    /**
     * Producer-defined name of the rejected premise, such as stations, outline
     * or solid surface.
     */
    contract: string;

    /**
     * The failure in the producer's terms, with the offending station or value
     * when available.
     */
    detail: string;

    /** Findings retained from the operation that rejected this premise. */
    findings?: readonly IAutoMovieGeometryError[];
  }

  /**
   * Borrowed physical station coordinates in millimetres. The check requires
   * at least two finite entries, each rising by at least a positive minimum
   * step.
   */
  export interface IStations extends ReadonlyArray<number> {
    /** Compile-time brand of a passed station check; absent at runtime. */
    readonly contract: "stations";
  }

  /**
   * Borrowed numbers whose magnitudes are within the caller's bound. The caller
   * assigns the units and keeps the values unchanged after admission.
   */
  export interface IJet extends ReadonlyArray<number> {
    /** Compile-time brand of a passed magnitude check; absent at runtime. */
    readonly contract: "jet";
  }

  /**
   * Borrowed closed ring of world [x, y, z] points in millimetres, in vertex
   * order. The check requires finite points and a nonzero X/Z shoelace sum.
   */
  export interface IRing
    extends ReadonlyArray<readonly [number, number, number]> {
    /** Compile-time brand of a passed ring check; absent at runtime. */
    readonly contract: "ring";
  }
}
