import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanPerformanceAim,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionTargetShadow,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { HumanAimReader } from "../HumanAimReader";
import { heading } from "./heading";

/**
 * The aim of no target: a virtual opponent straight ahead of the performer at
 * the line's height (`own.heights`), at the target's range or the performer's
 * own arm's length, facing back at them.
 */
export function prepareNoneAim(
  target: IAutoMovieMotionTargetShadow,
  own: IAutoMovieMotionHumanPerformanceAim.IOwn,
): HumanAimReader {
  const { line, range }: IAutoMovieMotionTargetShadow = target;
  const y: number =
    line === "low"
      ? own.heights.low
      : line === "high"
        ? own.heights.high
        : own.heights.middle;
  const distance: number = range ?? own.range;
  return (
    _: number,
    posture: IAutoMovieMotionHumanPosture,
  ): ReturnType<HumanAimReader> => {
    const forward: IAutoMovieVector3 = heading(posture.yaw);
    return { success: true, value: {
      point: AutoMovieEngineVector3.add(
        { x: posture.root.x, y, z: posture.root.z },
        AutoMovieEngineVector3.scale(forward, distance),
      ),
      normal: AutoMovieEngineVector3.scale(forward, -1),
    } };
  };
}
