import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareHumanPlan } from "../action-preparation/prepareHumanPlan";
import { motionHumanLieDown } from "../floor-support/recovery/motionHumanLieDown";

/**
 * A transition onto the floor: the body goes down from standing, kneeling or
 * crouched over the hands through floor postures at the act's instants, and
 * lies or sits in the last one to the act's end.
 */
export function baseLieDown<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.ILieDown<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const planned: ReturnType<typeof motionHumanLieDown<Instant>> = motionHumanLieDown(context, props);
  return planned.success ? { ...planned, value: prepareHumanPlan(planned.value) } : planned;
}
