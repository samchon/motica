import type {
  IAutoMovieMotionError,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareLiveHumanFrame } from "../reference-frames/prepareLiveHumanFrame";
import type { IHumanReachSample } from "./IHumanReachSample";

/** Keep a live elbow or knee pole's finding at its sampled second. */
export function prepareHumanReachPole(
  context: IAutoMovieMotionHumanActionContext,
  target: IAutoMovieMotionFrameTarget,
): IHumanReachSample<IAutoMovieVector3> {
  const frame: ReturnType<typeof prepareLiveHumanFrame> = prepareLiveHumanFrame(context, target);
  function read(posture: IAutoMovieMotionHumanPosture, t: number): IAutoMovieVector3 {
    return frame.pose((): IAutoMovieMotionHumanPosture => posture, t).position;
  }
  function observe(posture: IAutoMovieMotionHumanPosture, t: number): IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> {
    const observed: ReturnType<typeof frame.at> = frame.at((): IAutoMovieMotionHumanPosture => posture, t);
    return observed.success ? { ...observed, value: observed.value.position } : observed;
  }
  return Object.assign(read, { observe });
}
