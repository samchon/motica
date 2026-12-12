import type { AutoMovieVector3Tuple } from "./AutoMovieVector3Tuple";
import type { IAutoMovieCubicBezierCurve64 } from "./IAutoMovieCubicBezierCurve64";
import type { IAutoMovieLocalHermiteStream64Counts } from "./IAutoMovieLocalHermiteStream64Counts";
import type { IAutoMovieLocalHermiteStream64FaceRange } from "./IAutoMovieLocalHermiteStream64FaceRange";

/**
 * Physical-station Hermite streaming input, published chunks and terminal
 * counts.
 */
export namespace IAutoMovieLocalHermiteStream64 {
  /**
   * Immutable normalized millimetre paths at increasing physical stations.
   * planLocalHermite64 admits names, tolerance and safe budgets, then
   * AutoMovieEngineLocalHermiteField64.prepare admits matching stations and
   * open continuous paths. Keep the input unchanged until completion or
   * cancellation because field and planning closures retain these arrays and
   * policy values.
   */
  export interface IInput {
    /** Nonblank run name used to form generated interval/root-cell patch IDs. */
    name: string;
    /**
     * Nonblank physical identity scope for generated station and interval
     * vertices; separate independent sheets use distinct domains.
     */
    topologyDomain: string;
    /**
     * At least two finite strictly increasing physical station coordinates in
     * millimetres, one per path; adjacent widths must remain finite.
     */
    stations: readonly number[];
    /**
     * Open cubicBezier millimetre paths with normalized phase, one per
     * station. Span endpoints must match exactly; complete common-partition
     * restriction preserves different authored knot layouts.
     */
    paths: readonly IAutoMovieCubicBezierCurve64[];
    /**
     * Positive finite field-to-piecewise-linear Taylor estimate request in
     * millimetres; binary64 evaluation is not an outward-rounded or
     * source-fidelity certificate.
     *
     * @exclusiveMinimum 0
     */
    toleranceMm: number;
    /**
     * Positive safe integer bound on pending plus retained adaptive leaves per
     * interval. Exceeding it discards that interval's entire plan with a
     * reason.
     *
     * @exclusiveMinimum 0
     * @type int64
     * @maximum 9007199254740991
     */
    maxCellsPerInterval: number;
    /**
     * Safe integer maximum new vertices in one chunk, at least three;
     * references to earlier published indices do not consume new-vertex
     * capacity.
     *
     * @minimum 3
     * @type int64
     * @maximum 9007199254740991
     */
    maxVerticesPerChunk: number;
    /**
     * Quadratic station derivative stencils by default, or explicit ruled
     * secants. Ruled station normals use the right incident interval except at
     * the final station, which uses the left; neither choice certifies global
     * C1.
     */
    stationInterpolation?: "quadratic" | "ruled";
    /**
     * Nonnegative safe integer first global output index; omitted selects zero.
     * Emission records index exhaustion as unprocessed work.
     *
     * @minimum 0
     * @type int64
     * @maximum 9007199254740991
     */
    vertexOffset?: number;
  }

  /**
   * Newly published metre vertices and global indices; previous chunk vertices
   * may be referenced. Each yielded record owns its arrays and is no longer
   * appended by the generator. A failed interval may publish an empty
   * diagnostic chunk or retain an already emitted finite prefix; construction
   * lines are only added after normal emission.
   */
  export interface IChunk {
    /**
     * Zero-based physical interval index j between stations[j] and
     * stations[j+1].
     */
    interval: number;
    /** First global index of this newly published vertex suffix. */
    vertexStart: number;
    /**
     * Flat xyz triples of newly published model-metre positions, without a
     * world transform.
     */
    positions: number[];
    /**
     * Flat xyz unit pathPartial cross stationPartial normals aligned with
     * positions; zero for unnormalizable analytic normals. Shared station
     * vertices retain the owner's normal.
     */
    normals: number[];
    /** Source-free logical generated position identities. */
    physicalVertexIds: string[];
    /** Global indices into this and previously published chunks. */
    indices: number[];
    /** Actual saved-path construction in model metres. */
    construction: IConstructionPath[];
    /** Local failures and independent qualification messages. */
    diagnostics: string[];
    /** Actual retained work, output and arithmetic counts. */
    counts: IAutoMovieLocalHermiteStream64Counts;
    /** Local analytic patch attribution with chunk-relative triangle offsets. */
    faceRanges: IAutoMovieLocalHermiteStream64FaceRange[];
  }

  /** Open path line sampled from a published station boundary. */
  export interface IConstructionPath {
    /** Original saved path name for this station line. */
    id: string;

    /** The saved and emitted path is open. */
    closed: false;

    /**
     * Fresh copied model-metre samples in increasing normalized path
     * coordinate, taken from the actual emitted station boundary.
     */
    points: AutoMovieVector3Tuple[];
  }

  /**
   * Complete-run counts and explicit interval limitations, returned after
   * generator exhaustion. Cancellation after a finite prefix does not deliver
   * this record.
   */
  export interface ISummary {
    /** Admitted station interval count. */
    intervals: number;
    /** Intervals containing unresolved or unprocessed regions. */
    omittedIntervals: number;
    /** Actual published render vertex count. */
    vertices: number;
    /** Actual retained triangle count. */
    triangles: number;
    /**
     * Interval planning/emission failure reasons. Per-chunk normal, zero-area
     * and continuity qualification messages are not all copied into this
     * array.
     */
    diagnostics: string[];
  }
}
