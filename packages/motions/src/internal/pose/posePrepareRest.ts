import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPose,
  IAutoMovieMotionHumanPosture,
} from "@automovie/interface";

import { prepareHumanFloorRestHeight } from "../floor-support/prepareHumanFloorRestHeight";
import { prepareHumanFrame } from "../reference-frames/prepareHumanFrame";

/**
 * The root height at which a posture rests on a level support: its lowest
 * collider touching the support frame's height, its limb goals set aside
 * so only its joint angles and attitude decide what touches.
 */
export function posePrepareRest(
  context: IAutoMovieMotionHumanActionContext,
  props: Omit<IAutoMovieMotionHumanPose.IRest, "posture">,
): IAutoMovieResult<(posture: IAutoMovieMotionHumanPosture) => number, IAutoMovieMotionError, null> {
  const support: ReturnType<ReturnType<ReturnType<typeof prepareHumanFrame>>["at"]> =
    prepareHumanFrame(context, props.support)().at(0);
  if (!support.success) return support;
  const height: ReturnType<typeof prepareHumanFloorRestHeight> =
    prepareHumanFloorRestHeight(context.body);
  const floor: number = support.value.position.y;
  return {
    ...support,
    value: (posture: IAutoMovieMotionHumanPosture): number => height(posture) + floor,
  };
}
