import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
} from "@automovie/interface";

import { prepareBaseHangingSwingPlan } from "./prepareBaseHangingSwingPlan";

/** Measure a rigid body's pendulum about a fixed line through its entry grips. */
export function measureBaseHangingSwing(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.IMeasureSwing,
): IAutoMovieMotionHumanBase.ISwingMeasure {
  const plan: ReturnType<typeof prepareBaseHangingSwingPlan> =
    prepareBaseHangingSwingPlan(context, props, 0);
  return plan.success ? { ...plan, value: plan.value.measure } : plan;
}
