import type {
  AutoMovieMotionHumanChannel,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareHumanBeneathProjection } from "./prepareHumanBeneathProjection";

/** Measure the displayed lower posture with its delayed inputs at an action second. */
export function prepareHumanBeneathObservation(
  context: IAutoMovieMotionHumanActionContext,
  end: number = Infinity,
  channels?: readonly AutoMovieMotionHumanChannel[],
): (t: number) => IAutoMovieResult<IAutoMovieMotionHumanPosture, IAutoMovieMotionError, null> {
  function posture(value: IAutoMovieMotionHumanPosture): IAutoMovieMotionHumanPosture {
    return value;
  }
  return prepareHumanBeneathProjection(context, (): typeof posture => posture, end, channels);
}
