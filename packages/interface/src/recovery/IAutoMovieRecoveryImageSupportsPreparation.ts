/**
 * Prepare a shared millimetre row chart for measured orthographic image
 * support.
 */

export namespace IAutoMovieRecoveryImageSupportsPreparation {
  /**
   * Input `limits` of the operation: Admit at least three measured views under
   * explicit view and source-row limits.
   */
  export interface ILimits {
    /**
     * Maximum admitted measured view count, as a positive safe integer.
     *
     * @type int64
     * @minimum 1
     * @maximum 9007199254740991
     */
    maxViews: number;
    /**
     * Maximum total original support rows, as a positive safe integer,
     * counted before interpolation.
     *
     * @type int64
     * @minimum 1
     * @maximum 9007199254740991
     */
    maxRows: number;
  }

  /**
   * Result of the operation: Admit at least three measured views under explicit
   * view and source-row limits.
   */
  export interface IResult {
    /** Lower endpoint of the shared physical Y interval, in millimetres. */
    lower: number;

    /** Upper endpoint of the shared physical Y interval, in millimetres. */
    upper: number;

    /** Horizontal direction coefficients in source view order. */
    directions: IResultDirection[];

    /**
     * Unique original Y stations in the shared interval, increasing in
     * millimetres.
     */
    stations: number[];

    /**
     * Support intervals indexed by source view and then by common station. At
     * an unmeasured station, interpolate between adjoining rows of that view.
     */
    supports: IResultSupportItem[][];
  }

  /** One element of `directions` of `IResult`. */
  export interface IResultDirection {
    /** Dimensionless cosine of the supplied azimuth, along +X. */
    c: number;
    /** Dimensionless sine of the supplied azimuth, along +Z. */
    s: number;
  }

  /** One element of one element of `supports` of `IResult`. */
  export interface IResultSupportItem {
    /** Lower support bound along that view's image U, in millimetres. */
    lowerMm: number;
    /** Upper support bound along that view's image U, in millimetres. */
    upperMm: number;
  }
}
