import type {
  AutoMovieHumanSide,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanBend } from "../../../authoring/AutoMovieMotionHumanBend";
import { prepareHumanFrame } from "../../reference-frames/prepareHumanFrame";

/**
 * The knee's hint at a second: the pole's origin, or the place ahead of the
 * knee along the posture's heading.
 */
export function prepareKnee(
  context: IAutoMovieMotionHumanActionContext,
  side: AutoMovieHumanSide,
  pole: IAutoMovieMotionFrameTarget | undefined,
): (posture: IAutoMovieMotionHumanPosture, t: number) => IAutoMovieVector3 {
  if (pole === undefined)
    return AutoMovieMotionHumanBend.prepareKnee(context.body, side);
  const framed: ReturnType<typeof prepareHumanFrame> = prepareHumanFrame(
    context,
    pole,
  );
  return (
    posture: IAutoMovieMotionHumanPosture,
    t: number,
  ): IAutoMovieVector3 =>
    framed((): IAutoMovieMotionHumanPosture => posture).pose(t).position;
}
