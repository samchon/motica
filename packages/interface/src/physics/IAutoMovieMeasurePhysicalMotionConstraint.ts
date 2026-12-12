import type { IAutoMovieConstraintError } from "../errors/IAutoMovieConstraintError";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieMeasurePhysicalMotionConstraintAngleConstraint } from "./IAutoMovieMeasurePhysicalMotionConstraintAngleConstraint";
import type { IAutoMovieMeasurePhysicalMotionConstraintBlendAnchor } from "./IAutoMovieMeasurePhysicalMotionConstraintBlendAnchor";
import type { IAutoMovieMeasurePhysicalMotionConstraintDistanceConstraint } from "./IAutoMovieMeasurePhysicalMotionConstraintDistanceConstraint";
import type { IAutoMovieMeasurePhysicalMotionConstraintGoalConstraint } from "./IAutoMovieMeasurePhysicalMotionConstraintGoalConstraint";
import type { IAutoMovieMeasurePhysicalMotionConstraintLocalAnchor } from "./IAutoMovieMeasurePhysicalMotionConstraintLocalAnchor";
import type { IAutoMovieMeasurePhysicalMotionConstraintRayAnchor } from "./IAutoMovieMeasurePhysicalMotionConstraintRayAnchor";
import type { IAutoMovieMotionAudit } from "./IAutoMovieMotionAudit";

/**
 * Displayed-pose witnesses, time-windowed geometric promises and finite-sample
 * audit results.
 */
export namespace IAutoMovieMeasurePhysicalMotionConstraint {
  /**
   * A displayed bone-origin witness, a rigid local offset, a ray extension or a
   * blend between origins.
   *
   * The union excludes simultaneous localPoint, ray and blend; offsets and ray
   * distance are metres, while blend weight is dimensionless in [0,1].
   * The prepared motion-constraint reader resolves witnesses from the supplied body's
   * frame without modifying it; an omitted localPoint uses the bone origin.
   * Motion-audit admission checks bone references and parameters; measurement
   * rejects missing poses or coincident ray origins instead of inventing a
   * witness.
   */
  export type IAnchor =
    | IAutoMovieMeasurePhysicalMotionConstraintLocalAnchor
    | IAutoMovieMeasurePhysicalMotionConstraintRayAnchor
    | IAutoMovieMeasurePhysicalMotionConstraintBlendAnchor;

  /** A ray from one bone's origin through the anchor bone's. */
  export interface IRay {
    /**
     * The bone whose origin the ray starts at; distinct from the anchor's bone
     * and never coincident with it.
     */
    from: string;

    /** How far past the anchor bone's origin the witness lies, metres, >= 0. */
    distance: number;
  }

  /** A blend toward another bone's origin. */
  export interface IBlend {
    /** The bone blended toward. */
    other: string;

    /**
     * The share of the way from the anchor bone's origin to `other`'s.
     * @minimum 0
     * @maximum 1
     */
    weight: number;
  }

  /**
   * A time-windowed goal, distance or bend promise evaluated against displayed
   * poses.
   *
   * Kind chooses required witnesses; limits use metres for goal/distance and
   * radians for bend, where straight is zero. The inclusive window uses film
   * seconds. AutoMovieEngineMotionAudit invokes optional enabled before
   * measuring and target only for enabled goal samples; callbacks are
   * synchronous, borrowed for the run and must not mutate poses. Admission
   * requires a nonblank label, an ordered window and at least one bound;
   * disabled samples are skipped. Callback failures and degenerate angle
   * geometry reject the audit.
   */
  export type IConstraint =
    | IAutoMovieMeasurePhysicalMotionConstraintGoalConstraint
    | IAutoMovieMeasurePhysicalMotionConstraintDistanceConstraint
    | IAutoMovieMeasurePhysicalMotionConstraintAngleConstraint;

  /** The identity, window, limits and phase predicate every constraint carries. */
  export interface IConstraintBase {
    /** Caller-owned measurement identity. */
    label: string;

    /** Inclusive first film second. */
    start: number;

    /** Inclusive last film second. */
    end: number;

    /** Inclusive lower acceptance limit; omitted means unbounded. */
    minimum?: number;

    /** Inclusive upper acceptance limit; omitted means unbounded. */
    maximum?: number;

    /**
     * Optional synchronous phase predicate at film seconds; only false skips
     * the sample. Omitted means enabled throughout the inclusive window;
     * exceptions reject the audit.
     */
    enabled?: (t: number) => boolean;
  }

  /**
   * Promise of the complete finite-sample motion audit.
   *
   * Samples counts all sampled instants including both endpoints; findings
   * retains every measured bound violation, with units selected by its kind.
   * AutoMovieEngineMotionAudit.run allocates the result and finding records;
   * callers may edit them after the promise resolves. A refusal retains the
   * samples the audit actually completed. An empty findings array certifies
   * only the sampled instants.
   */
  export type IRunResult = Promise<IAutoMovieResult<IRunResultValue, IAutoMovieConstraintError, IRunResultValue | null>>;

  /** The `IRunResult`. */
  export interface IRunResultValue {
    /**
     * Number of sampled instants: ceil((end-start)*rate)+1, including a final
     * sample clamped to end.
     */
    samples: number;

    /**
     * New mutable array of all violations encountered; empty means all supplied
     * checks passed at the sampled instants.
     */
    findings: IAutoMovieMotionAudit.IFinding[];
  }
}
