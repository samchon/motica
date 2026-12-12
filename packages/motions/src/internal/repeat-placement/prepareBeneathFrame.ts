import type {
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
} from "@automovie/interface";

import { prepareLiveHumanFrame } from "../reference-frames/prepareLiveHumanFrame";
import type { BeneathFrame } from "./BeneathFrame";

/**
 * Prepare a target's frame on the posture so far; what cannot be read is
 * refused where it is read.
 */
export function prepareBeneathFrame(
  context: IAutoMovieMotionHumanActionContext,
  target: IAutoMovieMotionFrameTarget,
): BeneathFrame {
  if (target.type === "world") {
    const fixed: ReturnType<BeneathFrame> = { success: true, value: target.transform };
    return (): ReturnType<BeneathFrame> => fixed;
  }
  const frame: ReturnType<typeof prepareLiveHumanFrame> = prepareLiveHumanFrame(context, target);
  return (posture: IAutoMovieMotionHumanPosture, t: number): ReturnType<BeneathFrame> =>
    frame.at((): IAutoMovieMotionHumanPosture => posture, t);
}
