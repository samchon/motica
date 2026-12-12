/** Callable local refinement of a fixed calibrated pixel correspondence subset. */

export namespace IAutoMovieRecoveryCameraPoseRefinement {
  /**
   * Input `initial` of the operation: Refine rotation and the unit translation
   * direction using signed Sampson residuals at the supplied pixel loss scale.
   */
  export interface IInitial {
    /**
     * Nine row-major coefficients rotating first-camera axes into the second
     * camera.
     */
    rotation: readonly number[];

    /** Initial unit translation direction in second-camera axes. */
    translation: readonly [number, number, number];
  }

  /**
   * Input `policy` of the operation: Refine rotation and the unit translation
   * direction using signed Sampson residuals at the supplied pixel loss scale.
   */
  export interface IPolicy {
    /** Positive soft-L1 scale for each signed Sampson residual, in pixels. */
    lossScalePx: number;

    /**
     * Positive lower bound on the dimensionless smallest-to-largest
     * normalized original design ratio.
     *
     * @exclusiveMinimum 0
     */
    minimumDesignRatio: number;

    /**
     * Positive work cap for one fixed-subset nonlinear optimizer.
     *
     * @exclusiveMinimum 0
     */
    maxIterations: number;

    /**
     * Positive Jacobi sweep limit for each singular decomposition.
     *
     * @exclusiveMinimum 0
     */
    maxSweeps: number;
  }

  /**
   * Result of the operation: Refine rotation and the unit translation direction
   * using signed Sampson residuals at the supplied pixel loss scale.
   */
  export interface IResult {
    /** Refined proper rotation from first-camera to second-camera coordinates. */
    rotation: number[];

    /** Refined unit translation direction in second-camera coordinates. */
    translation: [number, number, number];

    /** Row-major calibrated pixel fundamental matrix of the selected pose. */
    fundamental: number[];

    /**
     * True when the fixed-subset fit stops on gradient, accepted step size or
     * cost improvement.
     */
    converged: boolean;

    /**
     * Recorded local stop reason. An iteration-budget stop reports unfinished
     * work.
     */
    termination: "gradient" | "step" | "cost" | "iteration-budget";

    /** Count of local trial steps, including rejected steps. */
    iterations: number;

    /**
     * Number of selected trial steps that strictly lowered the robust
     * objective.
     */
    acceptedSteps: number;

    /** Initial fixed-subset soft-L1 objective, in squared pixels. */
    initialCost: number;

    /**
     * Final value of the same objective at the last selected pose, in squared
     * pixels.
     */
    finalCost: number;

    /**
     * Smallest visited singular-value ratio of the weighted and column-scaled
     * undamped Jacobian.
     */
    minimumLocalDesignRatio: number;
  }
}
