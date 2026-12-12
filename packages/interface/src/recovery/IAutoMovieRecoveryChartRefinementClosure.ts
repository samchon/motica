/**
 * Callable application of one rectangular leaf split and its required interface
 * closure.
 */

export namespace IAutoMovieRecoveryChartRefinementClosure {
  /**
   * Input `input` of the operation: Split the named leaf on the requested
   * normalized axis and propagate any corresponding closure splits needed by
   * neighboring leaf intervals.
   */
  export interface IInput {
    /** Current complete rectangular leaf cover in the normalized chart. */
    leaves: readonly IInputLeave[];

    /** Initial requested split before interface closure. */
    request: IInputRequest;

    /**
     * Positive safe ceiling on the complete refined leaf population.
     *
     * @exclusiveMinimum 0
     */
    maxLeaves: number;
  }

  /**
   * Result of the operation: Split the named leaf on the requested normalized
   * axis and propagate any corresponding closure splits needed by neighboring
   * leaf intervals.
   */
  export interface IResult {
    /** Complete ordered leaf set after requested and propagated splits. */
    leaves: IResultLeave[];

    /** Applied requested and propagated splits in execution order. */
    splits: IResultSplit[];

    /** Observed closure and partition findings retained in order. */
    diagnostics: string[];
  }

  /** One element of `leaves` of `IInput`. */
  export interface IInputLeave {
    /** Stable ID of this current chart leaf. */
    id: string;

    /** Original root leaf from which this leaf descends. */
    root: string;

    /** Subdivision depth below the original partition. */
    level: number;

    /** Global normalized bounds [uMin, uMax, vMin, vMax]. */
    bounds: readonly [number, number, number, number];
  }

  /** The `request` of `IInput`. */
  export interface IInputRequest {
    /** Existing leaf ID addressed by the split. */
    leaf: string;
    /** Normalized chart split axis, 0 for U or 1 for V. */
    axis: 0 | 1;
    /** Global normalized split coordinate inside the leaf. */
    parameter: number;
  }

  /** One element of `leaves` of `IResult`. */
  export interface IResultLeave {
    /** Stable retained or newly created leaf ID. */
    id: string;

    /** Original root partition cell of this leaf. */
    root: string;

    /** Subdivision depth of the retained leaf. */
    level: number;

    /** Retained normalized leaf bounds [uMin, uMax, vMin, vMax]. */
    bounds: [number, number, number, number];
  }

  /** One element of `splits` of `IResult`. */
  export interface IResultSplit {
    /** Leaf ID split at this step. */
    leaf: string;

    /** Normalized axis of the applied split. */
    axis: 0 | 1;

    /** Global normalized coordinate used by that split. */
    parameter: number;

    /** Whether the step was requested or required by interface closure. */
    reason: "requested" | "interface-closure";
  }
}
