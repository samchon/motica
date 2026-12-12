import type {
  AutoMovieHumanSide,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanBend } from "../../../authoring/AutoMovieMotionHumanBend";
import type { IHumanReachSample } from "../IHumanReachSample";
import { prepareHumanReachPole } from "../prepareHumanReachPole";

/**
 * The knee's hint at a second: the pole's origin, or the place ahead of the
 * knee along the posture's heading.
 */
export function prepareKnee(
  context: IAutoMovieMotionHumanActionContext,
  side: AutoMovieHumanSide,
  pole: IAutoMovieMotionFrameTarget | undefined,
): IHumanReachSample<IAutoMovieVector3> {
  if (pole === undefined)
    return AutoMovieMotionHumanBend.prepareKnee(context.body, side);
  return prepareHumanReachPole(context, pole);
}
