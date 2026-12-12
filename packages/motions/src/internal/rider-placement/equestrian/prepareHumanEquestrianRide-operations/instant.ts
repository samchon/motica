import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import type { Context } from "./Context";
import { refuse } from "./refuse";
import { times } from "./times";

/**
 * The single cue event inside this ride.
 */
export function instant(context: Context, id: string, axis: string): IAutoMovieResult<number, IAutoMovieMotionError, null> {
  const read = times(context, id);
  if (!read.success) return read;
  const active: readonly number[] = read.value.filter(
    (t: number): boolean => t >= 0 && t <= context.params.duration,
  );
  if (active.length !== 1)
    return refuse(
      axis,
      id,
      `the track has ${active.length} distinct instants in this ride`,
      "provide one instant in the ride",
    );
  return { ...read, value: active[0]! };
}
