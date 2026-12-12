import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanCue,
  IAutoMovieResult,
  IAutoMovieScheduleCue,
} from "@automovie/interface";

import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Place beats and bar beginnings using the authored tempo, count, and meter. */
export function createHumanBeatCues(
  beats: IAutoMovieMotionHumanCue.IBeats,
): IAutoMovieResult<IAutoMovieScheduleCue[], IAutoMovieMotionError, null> {
  const { bpm, count }: IAutoMovieMotionHumanCue.IBeats = beats;
  const start: number = beats.start ?? 0;
  const meter: number = beats.meter ?? 4;
  if (bpm <= 0)
    return refuseHumanMotion({
      kind: "parameter", axis: "bpm", value: bpm,
      reason: "A beat track needs a positive tempo",
      fix: "give a tempo above zero beats per minute",
    });
  if (count <= 0)
    return refuseHumanMotion({
      kind: "parameter", axis: "count", value: count,
      reason: "A beat track's count must be positive",
      fix: "give a positive beat count",
    });
  if (meter <= 0)
    return refuseHumanMotion({
      kind: "parameter", axis: "meter", value: meter,
      reason: "A beat track's meter must be positive",
      fix: "give a positive number of beats per bar",
    });
  if (count + Math.ceil(count / meter) > 2 ** 32 - 1)
    return refuseHumanMotion({
      kind: "parameter", axis: "count", value: count,
      reason: "A beat track's cue count exceeds array capacity",
      fix: "reduce the beat count or split the track",
    });

  const track: IAutoMovieScheduleCue[] = [];
  for (let i: number = 0; i < count; ++i) {
    const t: number = start + (i * 60) / bpm;
    if (i % meter === 0) track.push({ name: "downbeat", time: t });
    track.push({ name: "beat", time: t });
  }
  return { success: true, value: track };
}
