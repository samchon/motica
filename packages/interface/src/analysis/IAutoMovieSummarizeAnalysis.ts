import type { AutoMovieAnalysisDomain } from "./AutoMovieAnalysisDomain";
import type { IAutoMovieAnalysisRun } from "./IAutoMovieAnalysisRun";

/** Data and callback contracts shared by the SummarizeAnalysis operations. */
export namespace IAutoMovieSummarizeAnalysis {
  /**
   * Roll every run of one design revision into one bounded verdict.
   *
   * A required domain with no run is its own gap; a run on a superseded
   * revision counts as stale. The status reads `meets` only when every required
   * domain answered against this revision and every judged metric met its
   * target. Throws on a blank revision, a bound that is not a positive safe
   * integer, an empty or unknown required domain, a run that fails validation,
   * or a duplicate run id.
   */
  export interface IProps {
    /** Runs to roll up; each is validated before it is counted. */
    runs: readonly IAutoMovieAnalysisRun[];

    /** Non-blank design revision the report is a verdict about. */
    revision: string;

    /** Domains the production requires an answer for; at least one, all known. */
    required: readonly AutoMovieAnalysisDomain[];

    /**
     * Positive safe-integer bound on listed gaps; defaults to
     * `AutoMovieEngineAnalysisReportMaxGaps`.
     *
     * @exclusiveMinimum 0
     */
    maxGaps?: number;
  }
}
