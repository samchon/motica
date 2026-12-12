import type { AutoMovieVector3Tuple } from "..";
import type { IAutoMovieGeometryError } from "../errors/IAutoMovieGeometryError";
import type { IAutoMovieRecoveryReconstruction } from "./IAutoMovieRecoveryReconstruction";

/**
 * Callable reconstruction of saved open paths and their explicit neighbor
 * transport.
 */

export namespace IAutoMovieRecoveryOpenReconstruction {
  /**
   * Result of the operation: Use the saved open cubics and admitted adjacent
   * connections to find maximal ordinary runs.
   */
  export interface IResult extends Omit<
    IAutoMovieRecoveryReconstruction,
    "construction"
  > {
    /**
     * Generated construction polylines including the retained closed
     * reconstruction and newly realized open runs.
     */
    construction: IConstructionLine[];

    /** Open continuation run counts and local generation outcomes. */
    openReports: IOpenReports;
  }

  /** One generated construction polyline. */
  export interface IConstructionLine {
    /** Stable generated construction line id. */
    id: string;

    /** Whether the generated line is closed. */
    closed: boolean;

    /** Generated physical line points in model metres. */
    points: Readonly<AutoMovieVector3Tuple>[];
  }

  /** Open continuation run counts and local generation outcomes. */
  export interface IOpenReports {
    /** Attempted individual open runs with their measured results. */
    runs: IOpenRun[];

    /** Number of admitted adjacent saved-section pair records. */
    pairs: number;

    /** Number of unsupported saved continuation groups. */
    unsupportedGroups: number;

    /** Number of admitted runs for which a generated part was appended. */
    generatedRuns: number;
  }

  /** One attempted open run and its measured result. */
  export interface IOpenRun {
    /** Stable generated run ID derived from its first saved open arc. */
    id: string;

    /** First saved section index in the continuation run. */
    firstSection: number;

    /** Last saved section index in the continuation run. */
    lastSection: number;

    /** Ordered saved cubic coefficient identities used by this run. */
    curves: string[];

    /** Whether grid generation returned a retained open-run part. */
    generated: boolean;

    /** Available local reason if grid generation failed. */
    reason: string | null;

    /** Original typed mesh generation findings for this run. */
    findings?: readonly IAutoMovieGeometryError[];

    /** Actual generated vertex count for this run. */
    vertices: number;

    /** Actual retained triangle count for this run. */
    triangles: number;

    /** Generated triangle candidates omitted for zero area. */
    omittedZeroAreaTriangles: number;

    /** Count of generated vertices with unqualified normal accumulation. */
    unresolvedVertexNormals: number;

    /** Generated vertices with no retained incident triangle. */
    isolatedVertices: number;

    /** Generated normal sums whose length overflowed binary64. */
    overflowedNormalSums: number;
  }
}
