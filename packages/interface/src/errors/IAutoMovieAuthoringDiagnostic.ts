import type { AutoMovieViolationKind } from "../validation/AutoMovieViolationKind";
import type { IAutoMovieConstraintError } from "./IAutoMovieConstraintError";
import type { IAutoMovieErrorBase } from "./IAutoMovieErrorBase";

/** A located authoring finding with its effect on the compiled shot. */
export interface IAutoMovieAuthoringDiagnostic
  extends IAutoMovieErrorBase<"authoring", AutoMovieViolationKind> {
  /** Stable authoring category, independent of the underlying constraint kind. */
  code:
    | "builder-failed"
    | "contract-mismatch"
    | "contract-realization-failed"
    | "stage-invalid"
    | "stage-warning"
    | "blocking-invalid"
    | "blocking-warning"
    | "performance-invalid"
    | "performance-warning"
    | "continuity-invalid"
    | "continuity-warning"
    | "pipeline-failed";

  /** Pipeline phase that owns the correction. */
  phase:
    | "build"
    | "stage"
    | "blocking"
    | "performance"
    | "contract"
    | "continuity";

  /** Why the finding affects confidence in the authored shot. */
  impact: string;

  /** The original finding when a constraint gate reports this phase diagnostic. */
  readonly cause?: IAutoMovieConstraintError;

  /** Signed distance beyond the underlying constraint. */
  readonly overshoot?: number;

  /** Refinement-graph node measured by the underlying constraint. */
  readonly node?: string;
}
