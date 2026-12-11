import type {
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionHumanPosture,
} from "@automovie/interface";

import type { HumanReachTrajectoryRead } from "../reach-placement/HumanReachTrajectoryRead";

/** Bind the checked stroke observation and its admitted playback. */
export function prepareStrokeGoal(
  observe: NonNullable<HumanReachTrajectoryRead["observe"]>,
): HumanReachTrajectoryRead {
  function read(posture: IAutoMovieMotionHumanPosture, time: number): IAutoMovieHumanLimbGoal {
    const result: ReturnType<typeof observe> = observe(posture, time);
    if (!result.success)
      throw new Error("An admitted stroke lost its goal during playback.", { cause: result });
    return result.value;
  }
  return Object.assign(read, { observe });
}
