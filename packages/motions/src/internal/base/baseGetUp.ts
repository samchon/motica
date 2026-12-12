import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareHumanPlan } from "../action-preparation/prepareHumanPlan";
import { motionHumanGetUp } from "../floor-support/recovery/motionHumanGetUp";

/**
 * A transition from the floor to standing: the body rises from lying,
 * kneeling or crouched through stances at the act's instants and stands at
 * the act's end.
 */
export function baseGetUp<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.IGetUp<Instant>,
): IAutoMovieResult<
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionError,
  (IAutoMovieMotionHumanPreparedPart & { end: number }) | null
> {
  const plan = motionHumanGetUp(context, props);
  if (!plan.success)
    return { ...plan, value: plan.value === null ? null : {
      ...prepareHumanPlan(plan.value),
      end: plan.value.end,
    } };
  return { ...plan, value: prepareHumanPlan(plan.value) };
}
