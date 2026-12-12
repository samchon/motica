import type {
  IAutoMovieClassifyPlaybackBoundary,
  IAutoMovieConstraintError,
  IAutoMovieResult,
} from "@automovie/interface";

/** Report the invalid bounds of an unavailable edit relation. */
export function refusePlaybackBoundary(
  props: IAutoMovieClassifyPlaybackBoundary.IProps,
): IAutoMovieResult.IFailure<null, IAutoMovieConstraintError> {
  const { before, after, timeline } = props;
  const { entries, runtime } = timeline;
  const errors: IAutoMovieConstraintError[] = [];
  if (entries.length === 0)
    errors.push({
      domain: "constraint",
      kind: "coverage",
      severity: "error",
      path: "$input.timeline.entries",
      value: entries,
      expected: "A playback timeline with at least one entry",
      reason: "The edit has no playback entries.",
      fix: "Prepare the timeline of an admitted sequence containing a shot.",
    });
  for (const [name, seconds] of [["before", before], ["after", after]] as const)
    if (seconds < 0 || seconds >= runtime)
      errors.push({
        domain: "constraint",
        kind: "range",
        severity: "error",
        path: `$input.${name}`,
        value: seconds,
        expected: `Playback seconds in [0, ${runtime})`,
        reason: `The ${name} instant lies outside the playback timeline.`,
        fix: "Choose a playback instant within the timeline.",
      });
  if (after < before)
    errors.push({
      domain: "constraint",
      kind: "temporal",
      severity: "error",
      path: "$input.after",
      value: after,
      expected: `An instant at or after ${before} seconds`,
      reason: "The later instant precedes the earlier instant.",
      fix: "Supply the two playback instants in chronological order.",
    });
  return { success: false, value: null, errors };
}
