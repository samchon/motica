import type { IAutoMovieProductionCheck } from "./IAutoMovieProductionCheck";

/**
 * Criterion for existing drawn diagnostic coverage in a selected capture
 * subject, view, pass and time scope.
 *
 * An interval needs coverage for every selected output frame. Mixed view or
 * pass cells in a selected scope make the aggregate audit insufficient.
 * Confirmed errors at requested times fail the criterion, while ambiguous
 * findings require a scoped retake.
 */
export interface IAutoMovieProductionCheckCapture
  extends IAutoMovieProductionCheck.IBase {
  /**
   * Routes to capture record evaluation and, when configured for an explicit
   * run, capture refresh.
   */
  readonly kind: "capture";

  /**
   * Project-relative capture record path. The checker uses its directory to
   * find retained stills and verifies refreshed record bytes.
   */
  readonly record: string;

  /**
   * Exact subject identity recorded by the capture. A different capture
   * subject cannot satisfy this criterion.
   */
  readonly subject: string;

  /**
   * Optional tokens for refreshing the record through the capture command on
   * an explicit run. Omission reads the existing record.
   */
  readonly capture?: readonly string[];

  /**
   * For an explicit capture refresh, supply at least one project-relative
   * input. The resulting receipt binds the declared input bytes and the
   * captured record bytes.
   *
   * With inputs omitted, status can use a record a plain `capture` wrote,
   * without a scoped receipt, when the production is the checkout root and the
   * record's revision matches the current revision exactly.
   */
  readonly inputs?: readonly string[];

  /** Required view identity on every captured cell at the selected time scope. */
  readonly view: string;

  /** Required pass identity on every captured cell at the selected time scope. */
  readonly pass: string;

  /**
   * Inspection continuity scope used to select coverage ranges and reported
   * finding episodes.
   */
  readonly occurrence: string;

  /**
   * Exact diagnostic check and checker-owned key to match against coverage,
   * episodes and unmatched audit entries.
   */
  readonly diagnostic: IAutoMovieProductionCheck.ICaptureDiagnostic;

  /**
   * Choose an exact continuous instant or a half-open interval of output
   * frame ordinals. Each requested sample needs a drawn cell, checked
   * coverage and matching still bytes.
   *
   * Pass a discriminated selection. A still addresses a single time and
   * consecutive frames require every output-frame ordinal.
   */
  readonly at: IAutoMovieProductionCheck.ICaptureTime;
}
