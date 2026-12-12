import type { IAutoMovieProductionCheckCapture } from "./IAutoMovieProductionCheckCapture";
import type { IAutoMovieProductionCheckCaptureFrames } from "./IAutoMovieProductionCheckCaptureFrames";
import type { IAutoMovieProductionCheckCaptureSecond } from "./IAutoMovieProductionCheckCaptureSecond";
import type { IAutoMovieProductionCheckDelivery } from "./IAutoMovieProductionCheckDelivery";
import type { IAutoMovieProductionCheckMeasurement } from "./IAutoMovieProductionCheckMeasurement";
import type { IAutoMovieProductionCheckReview } from "./IAutoMovieProductionCheckReview";
import type { IAutoMovieProductionCheckValidation } from "./IAutoMovieProductionCheckValidation";

/**
 * A production subject and its authored verification criteria. A subject can
 * address a whole delivery or a local model, motion or shot check.
 *
 * Keep the expected behavior and any scoped exception beside the authored
 * criterion. The status reader evaluates available evidence. An explicit run
 * executes selected measurement callbacks and configured capture refreshes.
 */
export interface IAutoMovieProductionCheck {
  /**
   * Nonblank stable subject key within the production. It selects the subject
   * and keys retained local receipt paths with each check ID.
   */
  readonly id: string;

  /**
   * Authored criterion list in report order. Check IDs are unique within this
   * subject.
   */
  readonly checks: readonly IAutoMovieProductionCheck.ICheck[];

  /**
   * Optional stage-name map of required check IDs. The runner reports a
   * required row even when the criterion is filtered out, disabled or removed.
   *
   * A requested stage must have a nonempty list of named requirements. Removing
   * a criterion from the check list leaves its required row blocked.
   */
  readonly required?: Readonly<Record<string, readonly string[]>>;
}

/** Authored production check variants and the current observation report. */
export namespace IAutoMovieProductionCheck {
  /** Two identifiers used together to select one capture diagnostic observation. */
  export interface ICaptureDiagnostic {
    /** Diagnostic check name emitted by the inspection owner. */
    readonly check: string;

    /**
     * Checker-defined subject identity for that diagnostic within the selected
     * occurrence.
     */
    readonly key: string;
  }

  /** Capture time selection: one continuous second or one frame interval. */
  export type ICaptureTime =
    | IAutoMovieProductionCheckCaptureSecond
    | IAutoMovieProductionCheckCaptureFrames;

  /** Nonempty half-open interval of output frames for a review criterion. */
  export interface IReviewFrames {
    /**
     * Nonnegative first required output frame, inclusive.
     *
     * @minimum 0
     */
    readonly fromFrame: number;

    /** Exclusive end, greater than the first required frame. */
    readonly endFrame: number;
  }

  /** Exact edit entry and shot pair for a review tied to a source occurrence. */
  export interface IReviewOccurrence {
    /** Zero-based edit entry ordinal the observation must identify. */
    readonly entry: number;

    /** Exact shot ID that must match the resolved cut occurrence. */
    readonly shot: string;
  }

  /**
   * Supported authored criteria, including scoped execution and retained
   * artifact observations.
   */
  export type ICheck =
    | IAutoMovieProductionCheckMeasurement
    | IAutoMovieProductionCheckCapture
    | IAutoMovieProductionCheckDelivery
    | IAutoMovieProductionCheckReview
    | IAutoMovieProductionCheckValidation;

  /**
   * Current scoped criterion outcome with stage membership and an owning
   * artifact link when available.
   */
  export interface IResult {
    /** ID of the production subject selected for this criterion. */
    readonly target: string;

    /**
     * Criterion ID within the subject. A removed required check retains its
     * requested ID.
     */
    readonly id: string;

    /**
     * Authored expectation shown to the director. A removed required definition
     * uses its ID.
     */
    readonly title: string;

    /**
     * Authored criterion scope for a part, view, time or case. A removed
     * required definition carries the requested stage.
     */
    readonly scope: string;

    /**
     * Current result distinguished as passed, failed, not-run, unobserved,
     * stale, disabled or awaiting-review.
     *
     * Passed and failed report a decisive current condition. Not-run means the
     * required operation or receipt is missing. Unobserved means existing
     * evidence cannot establish the criterion. Stale means evidence identity
     * changed. Disabled reflects configuration. Awaiting-review requests the
     * matching human observation.
     */
    readonly state:
      | "passed"
      | "failed"
      | "not-run"
      | "unobserved"
      | "stale"
      | "disabled"
      | "awaiting-review";

    /**
     * Observed value, decisive failure or next evidence action in the current
     * scope.
     */
    readonly message: string;

    /**
     * Optional project-relative receipt, capture, delivery or review record
     * path supporting the reported state.
     */
    readonly evidence?: string;

    /** Current SDK report and findings for a headless validation criterion. */
    readonly validation?: IAutoMovieProductionCheckValidation.IResult;

    /** Whether the requested stage names this criterion as required. */
    readonly required: boolean;
  }

  /**
   * Selection-ordered production check results and the current requested-stage
   * verdict.
   *
   * Filtering controls which checks execute. Required but unselected criteria
   * still appear and use current available evidence.
   */
  export interface IReport {
    /** Selected subject IDs in request order with repeated requests collapsed. */
    readonly targets: readonly string[];

    /** Requested stage name or null for an ordinary status or run. */
    readonly requiredStage: string | null;

    /**
     * Report rows in subject and check order, including all required rows even
     * when filtered or missing.
     */
    readonly items: readonly IResult[];

    /**
     * True when any requested-stage criterion has a state other than passed. An
     * ordinary status read has no blocking stage.
     */
    readonly blocked: boolean;
  }

  /** Metadata shared by the authored measurement and retained receipt criteria. */
  export interface IBase {
    /** Stable nonblank criterion key, unique among the subject's checks. */
    readonly id: string;

    /** Nonblank director-facing expectation for this criterion. */
    readonly title: string;

    /**
     * Nonblank label identifying the condition, part, view or time being
     * inspected.
     */
    readonly scope: string;

    /**
     * False preserves the criterion in the report but withholds execution.
     * Disabled required work still blocks the stage.
     */
    readonly enabled?: boolean;
  }
}
