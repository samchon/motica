import type { IAutoMovieMotionError, IAutoMovieMotionHumanPosture, IAutoMovieResult } from "@automovie/interface";

import type { IHumanReachSample } from "./IHumanReachSample";

/** A geometric read is total. A live read may decline the requested second. */
export function observeHumanReach<T>(
  read: IHumanReachSample<T>,
  posture: IAutoMovieMotionHumanPosture,
  time: number,
): IAutoMovieResult<T, IAutoMovieMotionError, null> {
  return read.observe?.(posture, time) ?? { success: true, value: read(posture, time) };
}
