import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import { AutoMovieMotionHumanCue } from "../../perform/AutoMovieMotionHumanCue";

/** Read the claps of one fixed tempo up to the exclusive end. */
export function clapTimes(
  first: number,
  end: number,
  rate: number,
): IAutoMovieResult<number[], IAutoMovieMotionError, null> {
  if (first >= end) return { success: true, value: [] };
  const cues = AutoMovieMotionHumanCue.beats({
    start: first,
    bpm: rate * 60,
    count: Math.ceil((end - first) * rate),
  });
  if (!cues.success) return cues;
  const claps: number[] = [];
  for (const cue of cues.value)
    if (cue.name === "beat" && cue.time < end) claps.push(cue.time);
  return { ...cues, value: claps };
}
