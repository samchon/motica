/** What one descent reads. */
export namespace IAutoMovieFitDigitDescent {
  /** What one descent reads. */
  export interface IProps {
    /** The start, the variables' values. */
    start: readonly number[];

    /**
     * Both residuals at `x`, metres.
     *
     * Synchronously return finite metre residual vectors of fixed lengths for
     * borrowed coordinate values: a nonempty primary, and a secondary that an
     * empty vector disables. Leave coordinates unchanged and propagate
     * failures. Reads include finite-difference probes for columns without
     * a derivative.
     */
    read: (x: readonly number[]) => IReading;

    /**
     * The variables projected into their range.
     *
     * Return a fresh finite coordinate vector with the same length and units as
     * start, projected into its admissible ranges. Leave borrowed inputs
     * unchanged; the initial point, derivative probes and accepted trials all
     * rely on this projection. Exceptions propagate and no callback is
     * retained.
     */
    project: (x: readonly number[]) => number[];

    /**
     * Positive finite variable resolution: the finite-difference step and the
     * stop.
     *
     * @exclusiveMinimum 0
     */
    step: number;

    /**
     * The primary residual's length at which the primary counts as met, at `x`
     * with its Jacobian.
     *
     * Read borrowed current coordinates and the primary Jacobian and return a
     * finite nonnegative metre residual-norm threshold. The callback is
     * synchronous, leaves both inputs unchanged and is discarded after descent;
     * failures propagate.
     */
    tolerance: (
      x: readonly number[],
      J1: readonly (readonly number[])[],
    ) => number;

    /**
     * The Jacobian of the stacked primary and secondary residuals at `x`, rows
     * by residual and columns by variable, in closed form: for a revolute
     * variable, its column of a point task is the joint's world axis crossed
     * with the point's offset from the joint, `w x (p - o)`, read from one
     * forward pass (pinocchio b4a2283, `algorithm/frames.hpp`,
     * `getFrameJacobian`). When omitted, the descent uses the reading's
     * analytic columns and probes the remaining coordinates.
     */
    jacobian?: (x: readonly number[]) => number[][];
  }

  /** Both residuals of one candidate, metres. */
  export interface IReading {
    /** The primary residual. */
    primary: number[];

    /** The secondary residual; empty when there is none. */
    secondary: number[];

    /**
     * Derivatives from the same posed reading, evaluated only for an accepted
     * candidate and when the descent has no full Jacobian callback.
     *
     * Return one entry per variable, ordered as the coordinates. Each entry
     * stacks primary then secondary derivatives in residual order. Leave an
     * entry undefined when that coordinate needs two finite-difference reads.
     */
    jacobianColumns?: () => readonly (readonly number[] | undefined)[];
  }
}
