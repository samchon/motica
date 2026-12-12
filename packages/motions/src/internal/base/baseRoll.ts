import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareHumanPlan } from "../action-preparation/prepareHumanPlan";
import { planHumanRoll } from "../floor-support/travel/planHumanRoll";

/**
 * Rolls forward or backward on the floor and returns to standing.
 */
export function baseRoll<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.IRoll<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const planned: ReturnType<typeof planHumanRoll<Instant>> = planHumanRoll(context, props);
  return planned.success ? { ...planned, value: prepareHumanPlan(planned.value) } : planned;
}
