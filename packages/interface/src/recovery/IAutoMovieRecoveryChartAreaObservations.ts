import type { AutoMovieVector3Tuple, IAutoMovieRecoveryChartFit } from "..";

/**
 * Callable construction of area-weighted rows from an admitted piecewise-affine
 * source chart.
 */

export namespace IAutoMovieRecoveryChartAreaObservations {
  /**
   * Input `input` of the operation: Clip positively oriented UV triangles to
   * the requested tensor or rectangular leaf partition.
   */
  export interface IInput {
    /** Original physical source vertices in the registered millimetre frame. */
    verticesMm: readonly Readonly<AutoMovieVector3Tuple>[];

    /** Source-vertex triples in positive UV winding. */
    triangles: readonly (readonly [number, number, number])[];

    /** Global normalized UV coordinates in source-vertex order. */
    parameters: readonly (readonly number[])[];

    /** U knot edges of the tensor partition when explicit rectangles are absent. */
    u: readonly number[];

    /** V knot edges of the tensor partition when explicit rectangles are absent. */
    v: readonly number[];

    /**
     * Optional complete rectangular leaf cover in [uMin, uMax, vMin, vMax]
     * order.
     */
    rectangles?: readonly (readonly [number, number, number, number])[];

    /**
     * Maximum number of weighted area observation rows; exceeding it refuses
     * the operation.
     */
    maxObservations: number;

    /**
     * Positive millimetre exchange length for the optional tangent derivative
     * objective.
     *
     * @exclusiveMinimum 0
     */
    physicalGradientLengthMm?: number;
  }

  /**
   * Result of the operation: Clip positively oriented UV triangles to the
   * requested tensor or rectangular leaf partition.
   */
  export interface IResult {
    /** Fitting observations indexed by their containing patch and local UV. */
    observations: IAutoMovieRecoveryChartFit.IInput["observations"][number][];

    /** Total original physical source-triangle area, in square millimetres. */
    sourceAreaMm2: number;

    /**
     * Total physical area represented by integrated clipped observations, in
     * square millimetres.
     */
    integratedAreaMm2: number;

    /** Number of clipped source triangle children integrated. */
    children: number;

    /**
     * Largest absolute retained-area discrepancy divided by source area over
     * the individual positive source triangles.
     */
    maximumRelativeAreaDiscrepancy: number;
  }
}
