import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareHumanPlan } from "../action-preparation/prepareHumanPlan";
import { motionHumanLieOn } from "../floor-support/recovery/motionHumanLieOn";

/**
 * Moves the body between a raised support's edge seat and lying on its face.
 */
export function baseLieOn<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.ILieOn<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, (IAutoMovieMotionHumanPreparedPart & { end: number }) | null> {
  const planned: ReturnType<typeof motionHumanLieOn<Instant>> = motionHumanLieOn(context, props);
  if (planned.success) return { ...planned, value: prepareHumanPlan(planned.value) };
  return {
    ...planned,
    value: planned.value === null ? null : { ...prepareHumanPlan(planned.value), end: planned.value.end },
  };
}
