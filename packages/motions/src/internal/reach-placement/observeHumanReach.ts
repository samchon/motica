import type { IAutoMovieMotionError, IAutoMovieMotionHumanPosture, IAutoMovieQuaternion, IAutoMovieResult } from "@automovie/interface";

import type { IHumanReachSample } from "./IHumanReachSample";

/** A geometric read is total. A live read may decline the requested second. */
export function observeHumanReach<T>(
  read: IHumanReachSample<T>,
  posture: IAutoMovieMotionHumanPosture,
  time: number,
  target?: (rotation: IAutoMovieQuaternion) => void,
): IAutoMovieResult<T, IAutoMovieMotionError, null> {
  return read.observe?.(posture, time, target) ?? { success: true, value: read(posture, time) };
}
