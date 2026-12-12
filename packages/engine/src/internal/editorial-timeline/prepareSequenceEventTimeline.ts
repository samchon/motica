import type {
  IAutoMovieConstraintError,
  IAutoMoviePlaybackEvent,
  IAutoMovieResult,
  IAutoMovieSequence,
  IAutoMovieShot,
} from "@automovie/interface";

import { prepareCheckedPlaybackTimeline } from "../shot-playback/prepareCheckedPlaybackTimeline";
import { sequenceEventTimeline } from "./sequenceEventTimeline";

/** Project cues only when the supplied source shots establish their clocks. */
export function prepareSequenceEventTimeline(
  sequence: IAutoMovieSequence,
  shots: readonly IAutoMovieShot[],
): IAutoMovieResult<IAutoMoviePlaybackEvent[], IAutoMovieConstraintError, IAutoMoviePlaybackEvent[] | null> {
  const layout: ReturnType<typeof prepareCheckedPlaybackTimeline> =
    prepareCheckedPlaybackTimeline(sequence, shots);
  if (layout.success)
    return { ...layout, value: sequenceEventTimeline(sequence, shots, layout.value) };
  if (layout.value === null) return { ...layout, value: null };
  const projected: IAutoMoviePlaybackEvent[] = sequenceEventTimeline(sequence, shots, layout.value);
  const end: number | null = layout.value.cueEnd;
  return { ...layout, value: end === null ? projected
    : projected.filter((event: IAutoMoviePlaybackEvent): boolean => event.globalTime < end) };
}
