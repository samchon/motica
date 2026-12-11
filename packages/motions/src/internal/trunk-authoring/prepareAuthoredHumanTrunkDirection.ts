import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanTrunkTarget,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanFrameLocal } from "../reference-frames/prepareHumanFrameLocal";
import type { IAuthoredHumanTrunkDirection } from "./IAuthoredHumanTrunkDirection";
import { prepareHumanTrunkTargetDirection } from "./prepareHumanTrunkTargetDirection";

/**
 * A direction over a window: the facing at its opening turned by a heading, or
 * the way from the hips to a target's origin, read once at the opening unless
 * the target is tracked live.
 */
export function prepareAuthoredHumanTrunkDirection(
  context: IAutoMovieMotionHumanActionContext,
  target: IAutoMovieMotionHumanTrunkTarget | undefined,
  opening: IAutoMovieMotionHumanPosture,
  start: number,
  heading: number = 0,
): IAutoMovieResult<IAuthoredHumanTrunkDirection, IAutoMovieMotionError, null> {
  if (target === undefined) {
    const facing: number = opening.yaw + heading;
    return {
      success: true,
      value: {
        live: false,
        azimuth: (posture: IAutoMovieMotionHumanPosture): ReturnType<IAuthoredHumanTrunkDirection["azimuth"]> =>
          ({ success: true, value: facing - posture.yaw }),
      },
    };
  }
  const wayTo: ReturnType<typeof prepareHumanTrunkTargetDirection> =
    prepareHumanTrunkTargetDirection(context, target);
  const first: ReturnType<typeof wayTo> = wayTo(opening, start);
  if (!first.success) return first;
  const live: boolean = target.track === "live";
  const value: IAuthoredHumanTrunkDirection = {
    live,
    azimuth(posture: IAutoMovieMotionHumanPosture, t: number): ReturnType<IAuthoredHumanTrunkDirection["azimuth"]> {
      const way: ReturnType<typeof wayTo> = live && (t !== start || posture !== opening)
        ? wayTo(posture, t)
        : { success: true, value: first.value };
      if (!way.success) return way;
      const local: IAutoMovieVector3 = prepareHumanFrameLocal({
        origin: { x: 0, y: 0, z: 0 },
        yaw: posture.yaw,
      })(way.value);
      return { ...way, value: (Math.atan2(local.x, local.z) * 180) / Math.PI };
    },
  };
  return { ...first, value };
}
