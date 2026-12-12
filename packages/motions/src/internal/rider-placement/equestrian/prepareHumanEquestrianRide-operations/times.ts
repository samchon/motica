import type { IAutoMovieMotionError, IAutoMovieResult, IAutoMovieScheduleCue } from "@automovie/interface";

import type { Context } from "./Context";

/**
 * Read unique, finite local seconds once from an authored cue track.
 */
export function times(context: Context, id: string): IAutoMovieResult<readonly number[], IAutoMovieMotionError, null> {
  const track = context.cue(id);
  if (!track.success) return track;
  const value: readonly number[] = track.value
    .map((cue: IAutoMovieScheduleCue): number => cue.time - context.offset)
    .sort((a: number, b: number): number => a - b)
    .filter(
      (value: number, index: number, list: readonly number[]): boolean =>
        index === 0 || value !== list[index - 1],
    );
  return { ...track, value };
}
