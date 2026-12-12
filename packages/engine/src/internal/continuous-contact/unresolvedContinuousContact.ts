import type {
  IAutoMovieConstraintError,
  IAutoMovieResolveContactEvents,
  IAutoMovieResult,
} from "@automovie/interface";

/** Preserve every pending pair and the window in which it may make contact. */
export function unresolvedContinuousContact(
  issues: readonly IAutoMovieResolveContactEvents.IContinuousIssue[],
): IAutoMovieResult.IFailure<IAutoMovieResolveContactEvents.IContinuousUnresolved, IAutoMovieConstraintError> {
  return {
    success: false,
    value: { type: "unresolved", issues },
    errors: issues.map(({ pair, window, reason }): IAutoMovieConstraintError => ({
      domain: "constraint",
      kind: "coverage",
      severity: "error",
      path: `$input.pairs[${pair}]`,
      value: { window, reason },
      expected: "Proof of the earliest contact or clearance within the search window",
      reason: `Contact for pair ${pair} remains unresolved (${reason}).`,
      fix: "Resolve the full motion and clearance of this pair in the reported window.",
    })),
  };
}
