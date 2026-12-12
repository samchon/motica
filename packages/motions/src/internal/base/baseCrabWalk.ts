import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareHumanPlan } from "../action-preparation/prepareHumanPlan";
import { planHumanCrabWalk } from "../floor-support/travel/planHumanCrabWalk";

/**
 * Crawls chest-up with opposite hands and feet stepping together.
 */
export function baseCrabWalk<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.ICrabWalk<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const planned: ReturnType<typeof planHumanCrabWalk<Instant>> = planHumanCrabWalk(context, props);
  return planned.success ? { ...planned, value: prepareHumanPlan(planned.value) } : planned;
}
