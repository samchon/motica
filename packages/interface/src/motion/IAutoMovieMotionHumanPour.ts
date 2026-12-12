import type { AutoMovieHumanSide } from "../human/AutoMovieHumanSide";

/**
 * Authoring contracts for one staged liquid transfer between rigid props. The
 * pour law admits the geometry and the quantities before it plans the arm.
 */
export namespace IAutoMovieMotionHumanPour {
  /**
   * One pour staged with a stationary, upright recipient and a source held
   * upright at entry.
   */
  export interface IParams {
    /** Held source subject with a rigid, upward-facing `lip` on a radial rim. */
    source: string;
    /**
     * Fixed recipient subject with an upward `mouth` socket and a `lip` on its
     * rim.
     */
    target: string;
    /** The hand already holding the source. Defaults to right. */
    hand?: AutoMovieHumanSide;
    /**
     * Maximum tilt away from upright, degrees in [35, 90].
     *
     * @minimum 35
     * @maximum 90
     */
    tilt: number;
    /**
     * Vertical gap from the recipient's mouth to the source's lip, metres in
     * [0.04, 0.18].
     *
     * @minimum 0.04
     * @maximum 0.18
     */
    gap: number;
    /** Seconds per stage in [0.2, 3], up to 10 seconds in total. */
    timing: IParamsTiming;
    /**
     * Finite nonnegative volume in the source at entry, millilitres.
     *
     * @minimum 0
     */
    sourceMl: number;
    /**
     * Finite nonnegative volume in the recipient at entry, millilitres.
     *
     * @minimum 0
     */
    targetMl: number;
    /**
     * Finite positive recipient capacity, millilitres.
     *
     * @exclusiveMinimum 0
     */
    capacityMl: number;
    /**
     * Positive amount discharged, millilitres, at most the source's entry
     * volume.
     *
     * @exclusiveMinimum 0
     */
    transferMl: number;
  }

  /** The timing object of {@link IParams}. */
  export interface IParamsTiming {
    /** Transport the source upright to the mouth. */
    approach: number;
    /** Rotate about the source's lip to the maximum tilt. */
    tip: number;
    /** Transfer liquid at the maximum tilt. */
    flow: number;
    /** Restore the source's upright attitude over the mouth. */
    right: number;
    /** Bring the upright source back to its entry pose. */
    retreat: number;
  }

  /** Authored balance at a second of the pour, in millilitres. */
  export interface ILiquid {
    /** Volume still in the source. */
    sourceMl: number;
    /** Volume in the recipient, at most its capacity. */
    targetMl: number;
    /** Cumulative volume spilled once the recipient filled. */
    spillMl: number;
  }
}
