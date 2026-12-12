import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanStep,
  IAutoMovieMotionHumanWalkParams,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IHumanPlan } from "../action-preparation/IHumanPlan";
import { placeHumanActionResult } from "../action-preparation/placeHumanActionResult";
import { prepareHumanPlan } from "../action-preparation/prepareHumanPlan";
import { planHumanGait } from "../gait-admission/planHumanGait";
import { runGait } from "../gait-admission/runGait";

/**
 * Prepares a complete walk or run in the given gait.
 */
export function stepGait(
  context: IAutoMovieMotionHumanActionContext<
    Omit<IAutoMovieMotionHumanWalkParams, "pace">
  >,
  props: IAutoMovieMotionHumanStep.IGait,
): IAutoMovieResult<IAutoMovieMotionHumanStep.IGaitPart, IAutoMovieMotionError, IAutoMovieMotionHumanStep.IGaitPart | null> {
  const gait = planHumanGait(context, {
    ...props,
    gait: typeof props.gait === "string" ? runGait(props.gait) : props.gait,
  });
  const placed: ReturnType<typeof placeHumanActionResult> = placeHumanActionResult(gait, context);
  if (!placed.success && placed.value === null) return { ...placed, value: null };
  const plan: IHumanPlan = placed.value!;
  return { ...placed, value: { ...prepareHumanPlan(plan), end: plan.end } };
}
