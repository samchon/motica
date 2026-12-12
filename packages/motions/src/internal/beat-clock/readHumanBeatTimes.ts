import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
  IAutoMovieResult,
} from "@automovie/interface";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * A music clock's beat seconds, from the action's start: a tempo's closed
 * form, or a cue track's instants as they fall or evened to their mean
 * interval, as the dance laws' beat clock reads a locked track (ported from
 * `exercise/internal/prepareDanceBeats.ts`).
 */
export function readHumanBeatTimes(
  context: IAutoMovieMotionHumanActionContext,
  source: IAutoMovieMotionHumanPhases.IBeatSource,
  count: number,
): IAutoMovieResult<number[], IAutoMovieMotionError, number[] | null> {
  if (source.type === "tempo") {
    if (source.bpm <= 0)
      return refuseHumanMotion({
        kind: "parameter",
        axis: "source.bpm",
        value: source.bpm,
        feasible: {
          kind: "range",
          minimum: 0,
          maximum: null,
          unit: "bpm",
          open: "minimum",
        },
        reason: `a tempo of ${source.bpm} beats per minute puts no beat after another`,
        fix: "give a positive tempo",
      });
    const offset: number = source.offset ?? 0;
    const period: number = 60 / source.bpm;
    const times: number[] = new Array<number>(count);
    times[0] = offset;
    for (let k: number = 1; k < count; ++k) times[k] = offset + k * period;
    return { success: true, value: times };
  }
  const event: string = source.event ?? "beat";
  const offset: number = context.offset;
  const earliest: number = offset - 1e-9;
  const cues: number[] = [];
  const track = context.cue(source.entity);
  if (!track.success) return track;
  for (const cue of track.value) {
    if (cue.name !== event || cue.time < earliest) continue;
    // Keep the Dance clock's allowance for roundoff at the action boundary.
    cues.push(Math.max(0, cue.time - offset));
    if (cues.length === count) break;
  }
  if (cues.length === 0)
    return refuseHumanMotion({
      kind: "participant",
      axis: "source.entity",
      value: source.entity,
      reason: `the cue track "${source.entity}" publishes no "${event}" from the action's start`,
      fix: "name a track that publishes the event after the start, or give a tempo",
    });
  if (count > cues.length) {
    const refused = refuseHumanMotion({
      kind: "parameter",
      axis: "count",
      value: count,
      feasible: { kind: "range", minimum: 1, maximum: cues.length, unit: "beats" },
      reason: `the cue track "${source.entity}" holds ${cues.length} "${event}" instants from the start, fewer than the ${count} read`,
      fix: "read fewer beats, or give a tempo",
    }, offset);
    return { ...refused, value: cues, ...(track.warnings === undefined ? {} : { warnings: track.warnings }) };
  }
  if (source.mode === "regularized" && count > 2) {
    const first: number = cues[0]!;
    const period: number = (cues[count - 1]! - first) / (count - 1);
    for (let k: number = 1; k < count - 1; ++k) cues[k] = first + k * period;
  }
  return { ...track, value: cues };
}
