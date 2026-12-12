import type { IAutoMovieMesh } from "../model/IAutoMovieMesh";
import type { IAutoMovieCubicBezierCurve64 } from "./IAutoMovieCubicBezierCurve64";

/** Data and callback contracts shared by the CurveGrid64 operations. */
export namespace IAutoMovieCurveGrid64 {
  /**
   * Corresponding open cubic paths with a common normalized parameter and
   * increasing station coordinates. The caller supplies correspondence;
   * interpolation cannot establish it.
   */
  export interface IInput {
    /** Stable construction identifier. */
    name: string;

    /**
     * Unique physical-instance namespace, distinct for independent coincident
     * sheets.
     */
    topologyDomain: string;

    /**
     * Finite increasing coordinates in one consistent physical or angular
     * chart.
     */
    stations: readonly number[];

    /**
     * Open cubic paths in mm, phaseUnit normalized, each covering exactly
     * [0,1].
     */
    paths: readonly IAutoMovieCubicBezierCurve64[];

    /** Complete station period; omission leaves the station dimension open. */
    period?: number;

    /**
     * Positive finite requested display spacing in mm; this is not a
     * full-surface error certificate.
     *
     * @exclusiveMinimum 0
     */
    resolutionMm: number;

    /**
     * Finite normalized path parameters included in sampling and published as
     * actual isocurves.
     */
    guides: readonly number[];

    /**
     * Optional finite additional station sample coordinates in the supported
     * domain; these do not supply curve values or constrain the interpolant.
     */
    stationSamples?: readonly number[];

    /**
     * Positive safe integer bounding generated vertices; invalid or excess
     * budgets reject before allocating output buffers.
     *
     * @exclusiveMinimum 0
     * @type int64
     * @maximum 9007199254740991
     */
    maxVertices: number;
  }

  /**
   * Newly generated mesh, actual generating construction and complexity
   * diagnostics. Coefficientwise station PCHIP is bounded in each control
   * coordinate; this does not certify injectivity, correspondence or surface
   * approximation error.
   */
  export interface IResult {
    /**
     * Engine-generated metre mesh with triangle-derived unit normals where
     * accumulation is resolved, zero normals otherwise, and explicit physical
     * identities.
     */
    mesh: IAutoMovieMesh;

    /** Actual surface paths and isocurves, in metres. */
    construction: IConstruction;

    /** Ordered actual mesh path and station sample parameters. */
    parameters: IParameterSamples;

    /**
     * Boundary positions in metres and analytic partials per normalized path
     * or declared station unit. Periodic stationLast repeats the exact
     * stationFirst owner.
     */
    boundaries: Record<
      "pathStart" | "pathEnd" | "stationFirst" | "stationLast",
      IBoundarySamples
    >;

    /** Complexity and degeneracy observations, not acceptance criteria. */
    counts: ICounts;
  }

  /** Publish the source paths and evaluated guide lines in metres. */
  export interface IConstruction {
    /**
     * All published construction positions are metres after the kernel's single
     * millimetre conversion.
     */
    units: "m";
    /**
     * Actual saved paths followed by requested evaluated guide isocurves;
     * these lines use the same generating field as the mesh.
     */
    lines: IConstructionLine[];
  }

  /** An ordered path or guide from the same field as the mesh. */
  export interface IConstructionLine {
    /**
     * Saved path name or producer-generated guide identity derived from the
     * construction name and normalized path parameter.
     */
    id: string;
    /**
     * Whether this line closes in the station direction; requested guides close
     * only when a station period was supplied.
     */
    closed: boolean;
    /**
     * Caller-owned Cartesian positions in metres, in the line's sampled
     * parameter order.
     */
    points: [number, number, number][];
  }

  /** The path and station coordinates used by the grid evaluator. */
  export interface IParameterSamples {
    /**
     * Increasing normalized path sample coordinates, including original span
     * boundaries and explicitly requested guides.
     */
    path: number[];
    /**
     * Actual station sample coordinates in the same physical or angular unit as
     * input.stations.
     */
    station: number[];
  }

  /** Copied boundary positions and their analytic partial derivatives. */
  export interface IBoundarySamples {
    /**
     * Copied boundary positions in metres, aligned with the corresponding
     * boundary's sampled path or station sequence.
     */
    positions: [number, number, number][];
    /**
     * Analytic Cartesian partial derivatives in metres per normalized path
     * unit; aligned with positions and not normalized tangent directions.
     */
    pathPartials: [number, number, number][];
    /**
     * Analytic Cartesian partial derivatives in metres per declared station
     * unit; aligned with positions.
     */
    stationPartials: [number, number, number][];
  }

  /** Work counts and numerical qualifications of the generated grid. */
  export interface ICounts {
    /** Number of supplied generating cubic paths. */
    paths: number;
    /** Sum of original cubic span counts across all input paths. */
    inputSpans: number;
    /**
     * Number of intervals in the union of all normalized path span
     * boundaries.
     */
    commonSpans: number;
    /**
     * Number of common path spans whose tensor station family was actually
     * constructed during ordered sampling.
     */
    evaluatedSpans: number;
    /**
     * Actual generated mesh vertex count, including boundary vertices without a
     * retained incident triangle.
     */
    vertices: number;
    /** Actual retained triangle count in the output index buffer. */
    triangles: number;
    /**
     * Proposed faces omitted when their generated cross-product magnitude was
     * zero or nonfinite.
     */
    omittedZeroAreaTriangles: number;
    /**
     * Generated vertices with zero or overflowed accumulated normals, retained
     * with zero normal.
     */
    unresolvedVertexNormals: number;
    /** Subset of unresolved normals with no incident emitted triangle. */
    isolatedVertices: number;
    /** Subset of unresolved normals whose accumulated length overflowed. */
    overflowedNormalSums: number;
    /**
     * Smallest retained triangle area in square millimetres; remains
     * Number.MAX_VALUE if no triangle was retained.
     */
    minimumTriangleAreaMm2: number;
  }
}
