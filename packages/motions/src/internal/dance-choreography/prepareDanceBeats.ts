import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDance,
  IAutoMovieMotionHumanDanceBeats,
  IAutoMovieResult,
  IAutoMovieScheduleCue,
} from "@automovie/interface";

import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Read one-based beats in action seconds, including fractions.
 *
 * Free timing starts after one span. Locked timing starts at the first cue
 * at or after entry. Exact locks subdivide each interval. Regularized locks and
 * extrapolation use the mean span. A single locked beat keeps the free span.
 *
 * @param context The occurrence and its cue tracks.
 * @param bpm The free tempo, in beats per minute.
 * @param beats The number of beats requested by the figure.
 * @param lock The cue track and timing mode, when supplied.
 * @param exactByDefault Whether an unspecified lock mode keeps each cue time.
 * @returns The period, lead and beat reader.
 * A lock needs enough advancing cues to establish its tempo.
 */
export function prepareDanceBeats(
  context: IAutoMovieMotionHumanActionContext,
  bpm: number,
  beats: number,
  lock: IAutoMovieMotionHumanDance.IParams["lock"],
  exactByDefault: boolean = false,
): IAutoMovieResult<IAutoMovieMotionHumanDanceBeats, IAutoMovieMotionError, null> {
  const tempo = admitHumanNumericRange("bpm", bpm, {
    kind: "range", minimum: 0, maximum: null, unit: "beats per minute", open: "minimum",
  });
  if (!tempo.success) return tempo;
  const count = admitHumanNumericRange("count", Math.round(beats), {
    kind: "range", minimum: 1, maximum: null, unit: "",
  });
  if (!count.success)
    return { ...count, errors: count.errors.map((error) => ({ ...error, value: beats })) };
  const track = lock === undefined ? undefined : context.cue(lock.of);
  if (track?.success === false) return track;
  const locked: readonly number[] =
    lock === undefined
      ? []
      : (track?.value ?? [])
          .filter(
            (c: IAutoMovieScheduleCue): boolean =>
              c.name === (lock.event ?? "beat") &&
              c.time >= context.offset - 1e-9,
          )
          .slice(0, beats)
          // Cues rounded just below the boundary are on the start instant.
          .map((c: IAutoMovieScheduleCue): number =>
            Math.max(0, c.time - context.offset),
          );
  if (lock !== undefined && locked.length < Math.min(2, beats))
    return refuseHumanMotion({
      kind: "parameter",
      axis: "lock",
      value: lock,
      feasible: null,
      reason: `the track ${lock.of} has ${locked.length} ${lock.event ?? "beat"} instants after the step starts, fewer than the ${Math.min(2, beats)} a tempo needs`,
      fix: "lock to a track with beats after the step's start, or give bpm instead",
    }, context.offset);
  // A single locked beat has no interval of its own, so it keeps the
  // tempo's: its offset from the start is a lead, not a period.
  const period: number =
    locked.length < 2
      ? 60 / bpm
      : (locked[locked.length - 1]! - locked[0]!) / (locked.length - 1);
  const interval = admitHumanNumericRange("beat interval", period, {
    kind: "range", minimum: 0, maximum: null, unit: "s", open: "minimum",
  });
  if (!interval.success) return interval;
  const lead: number = locked[0] ?? period;
  const exact: boolean =
    lock !== undefined &&
    (lock.mode === undefined ? exactByDefault : lock.mode === "exact");
  if (exact)
    for (let i: number = 1; i < locked.length; ++i) {
      const span = admitHumanNumericRange("beat interval", locked[i]! - locked[i - 1]!, {
        kind: "range", minimum: 0, maximum: null, unit: "s", open: "minimum",
      });
      if (!span.success) return span;
    }
  const value: IAutoMovieMotionHumanDanceBeats = {
    period,
    lead,
    count: beats,
    at: (k: number): number => {
      if (!exact || k < 1) return lead + (k - 1) * period;
      const index: number = Math.min(locked.length - 1, Math.floor(k - 1));
      const start: number = locked[index]!;
      const end: number = locked[index + 1] ?? start + period;
      return start + (end - start) * (k - 1 - index);
    },
  };
  return { success: true, value, ...(track?.warnings === undefined ? {} : { warnings: track.warnings }) };
}
