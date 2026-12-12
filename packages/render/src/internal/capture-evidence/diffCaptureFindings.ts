import type {
  IAutoMovieCaptureFindingDiff,
  IAutoMovieCaptureFindingDiffProps,
  IAutoMovieInspectionDiagnostics,
} from "@automovie/interface";

import type { ICaptureFindingSummary } from "./ICaptureFindingSummary";
import { carriedCaptureFinding } from "./carriedCaptureFinding";
import { indexCaptureFindingCoverage } from "./indexCaptureFindingCoverage";
import { loneCaptureFinding } from "./loneCaptureFinding";
import { summarizeCaptureFindings } from "./summarizeCaptureFindings";

/**
 * Compare this round's inspection findings with an earlier round's.
 *
 * The round outcome follows from this round's errors. Each finding identity,
 * its `scope`, `check`, `key`, `code` and ordered `paths`, is summarized per
 * round by its worst observation across its episodes, under
 * compareInspectionFindings, the order the reducer keeps an episode's worst
 * witness by.
 *
 * An identity only one round has is `fixed` or `new` only when the other round
 * checked its episode samples. An isolated second can match a recorded sample
 * exactly. To match inside a range, the captured frame clocks must agree on the
 * zero-origin output grid and every required frame must be checked. The elapsed
 * bounds of two ranges cannot establish that on their own. An identity both
 * rounds have is `carried` only if each audit checked the samples of both sets
 * of episodes. Its change compares the worst observations. With insufficient
 * coverage it is `unmatched` with the open coverage status or `not-sampled`,
 * retaining all available witnesses.
 *
 * The outcome reads errors only: `worse` when an error is new or carried worse,
 * `better` when none is new, carried worse or unmatched and one is fixed or
 * carried better, and `same` otherwise.
 *
 * @param props The earlier round's audit and this round's, either absent when
 *   that record has no diagnostics.
 * @returns The compared entries and outcome, or `omitted` naming the records
 *   without diagnostics.
 */
export function diffCaptureFindings(
  props: IAutoMovieCaptureFindingDiffProps,
): IAutoMovieCaptureFindingDiff {
  const { earlier, current }: typeof props = props;
  if (earlier === undefined || current === undefined)
    return {
      success: false,
      lacking: [
        ...(earlier === undefined ? ["earlier" as const] : []),
        ...(current === undefined ? ["current" as const] : []),
      ],
    };

  // Summarize both rounds, then walk this round's identities before the earlier-only ones.
  const before: Map<string, ICaptureFindingSummary> =
    summarizeCaptureFindings(earlier);
  const now: Map<string, ICaptureFindingSummary> =
    summarizeCaptureFindings(current);
  const obligations: Set<string> = new Set();
  for (const summary of before.values()) obligations.add(summary.obligation);
  for (const summary of now.values()) obligations.add(summary.obligation);
  const earlierSpans: Map<
    string,
    IAutoMovieInspectionDiagnostics.ICoverageRange[]
  > = indexCaptureFindingCoverage(earlier, obligations);
  const currentSpans: Map<
    string,
    IAutoMovieInspectionDiagnostics.ICoverageRange[]
  > = indexCaptureFindingCoverage(current, obligations);

  const entries: IAutoMovieCaptureFindingDiff.IEntry[] = [];
  for (const [key, summary] of now) {
    const old: ICaptureFindingSummary | undefined = before.get(key);
    const coveredEarlier: readonly IAutoMovieInspectionDiagnostics.ICoverageRange[] =
      earlierSpans.get(summary.obligation) ?? [];
    entries.push(
      old === undefined
        ? loneCaptureFinding(summary, coveredEarlier, "current")
        : carriedCaptureFinding(
            old,
            summary,
            coveredEarlier,
            currentSpans.get(summary.obligation) ?? [],
          ),
    );
  }
  for (const [key, summary] of before)
    if (!now.has(key))
      entries.push(
        loneCaptureFinding(
          summary,
          currentSpans.get(summary.obligation) ?? [],
          "earlier",
        ),
      );

  // Errors alone decide the outcome.
  const errors: IAutoMovieCaptureFindingDiff.IEntry[] = entries.filter(
    (entry: IAutoMovieCaptureFindingDiff.IEntry): boolean =>
      entry.category === "error",
  );
  const outcome: "worse" | "better" | "same" = errors.some(
    (entry: IAutoMovieCaptureFindingDiff.IEntry): boolean =>
      entry.state === "new" ||
      (entry.state === "carried" && entry.change === "worse"),
  )
    ? "worse"
    : !errors.some(
          (entry: IAutoMovieCaptureFindingDiff.IEntry): boolean =>
            entry.state === "unmatched",
        ) &&
        errors.some(
          (entry: IAutoMovieCaptureFindingDiff.IEntry): boolean =>
            entry.state === "fixed" ||
            (entry.state === "carried" && entry.change === "better"),
        )
      ? "better"
      : "same";
  return { success: true, outcome, entries };
}
