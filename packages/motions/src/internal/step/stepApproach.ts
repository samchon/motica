import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanApproach,
  IAutoMovieMotionHumanStep,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IHumanPlan } from "../action-preparation/IHumanPlan";
import { placeHumanActionResult } from "../action-preparation/placeHumanActionResult";
import { prepareHumanPlan } from "../action-preparation/prepareHumanPlan";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { planWalkApproach } from "../locomotion/planWalkApproach";

/**
 * Prepares a walk that stops a chest-relative gap from a target.
 */
export function stepApproach(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanApproach.IParams,
): IAutoMovieResult<IAutoMovieMotionHumanStep.IGaitPart, IAutoMovieMotionError, IAutoMovieMotionHumanStep.IGaitPart | null> {
  const read: IAutoMovieResult<ReturnType<typeof planWalkApproach>, IAutoMovieMotionError, null> = readHumanValidation(context, () => planWalkApproach({ ...context, params: props }));
  if (!read.success) return read;
  const walked: ReturnType<typeof planWalkApproach> = read.value;
  const placed: ReturnType<typeof placeHumanActionResult> = placeHumanActionResult(walked, context);
  if (!placed.success && placed.value === null) return { ...placed, value: null };
  const plan: IHumanPlan = placed.value!;
  return { ...placed, value: { ...prepareHumanPlan(plan), end: plan.end } };
}
