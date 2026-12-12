/**
 * Callable construction of two first-derivative observations from an affine
 * source triangle.
 */

export namespace IAutoMovieRecoveryChartPhysicalJet {
  /** One affine source triangle, its chart parameters and leaf bounds. */
  export interface IInput {
    /** Three original physical triangle vertices in registered millimetres. */
    pointsMm: readonly [
      readonly [number, number, number],
      readonly [number, number, number],
      readonly [number, number, number],
    ];

    /** Three original global UV coordinates in vertex order. */
    parameters: readonly [
      readonly [number, number],
      readonly [number, number],
      readonly [number, number],
    ];

    /** Containing leaf bounds [uMin, uMax, vMin, vMax]. */
    bounds: readonly [number, number, number, number];

    /**
     * Positive millimetre exchange length multiplying both tangent operators
     * and targets.
     *
     * @exclusiveMinimum 0
     */
    lengthMm: number;
  }

  /**
   * The triangle's two first-derivative observations and the measurements that
   * qualify them.
   */
  export interface IResult {
    /** Two independent chart derivative operators and their physical targets. */
    directions: [IDirection, IDirection];

    /** Physical source triangle area in square millimetres. */
    sourceAreaMm2: number;

    /**
     * Positive determinant of the source triangle's UV edge matrix.
     *
     * @exclusiveMinimum 0
     */
    determinantUv: number;

    /** Ratio of measured thin-QR tangent scales. */
    tangentScaleRatio: number;

    /** Maximum measured physical edge reconstruction discrepancy in millimetres. */
    reconstructionErrorMm: number;
  }

  /** One chart derivative operator and its observed physical target. */
  export interface IDirection {
    /**
     * Coefficient of the local u derivative in the declared physical
     * directional operator.
     */
    du: number;
    /**
     * Coefficient of the local v derivative in the declared physical
     * directional operator.
     */
    dv: number;
    /**
     * Observed target in the operation's millimetre exchange scale; derivative
     * rows retain their physical directional meaning.
     */
    targetMm: [number, number, number];
  }
}
