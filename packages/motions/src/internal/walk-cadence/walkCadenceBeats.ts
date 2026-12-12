import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanWalkCadence,
  IAutoMovieResult,
  IAutoMovieScheduleCue,
} from "@automovie/interface";

import type { IWalkCadenceTrack } from "./IWalkCadenceTrack";

/**
 * A cadence's beats, film seconds: the track's `beat` instants, or every
 * instant of a track that names none.
 * Parameter context: The walk's context.
 * Parameter cadence: The cadence.
 * Returns: The beats in order.
 */
export function walkCadenceBeats(
  context: IWalkCadenceTrack,
  cadence: IAutoMovieMotionHumanWalkCadence.ICadence,
): IAutoMovieResult<number[], IAutoMovieMotionError, null> {
  const placed = context.cue(cadence.cue);
  if (!placed.success) return placed;
  const track: readonly IAutoMovieScheduleCue[] = placed.value;
  const named: readonly IAutoMovieScheduleCue[] = track.filter(
    (c: IAutoMovieScheduleCue): boolean => c.name === "beat",
  );
  return { ...placed, value: (named.length === 0 ? track : named).map(
    (c: IAutoMovieScheduleCue): number => c.time,
  ) };
}
