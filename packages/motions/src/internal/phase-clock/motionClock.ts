import type { IAutoMovieMotionClock, IAutoMovieMotionClockInstant } from "@automovie/interface";

import { motionClockResult } from "./motionClockResult";

/** Build a generated clock whose names and duration have already been admitted. */
export function motionClock(
  end: number,
  instants: readonly IAutoMovieMotionClockInstant[],
): IAutoMovieMotionClock {
  const result: ReturnType<typeof motionClockResult> = motionClockResult(end, instants);
  if (!result.success) throw new Error(result.errors[0]!.reason, { cause: result });
  return result.value;
}
