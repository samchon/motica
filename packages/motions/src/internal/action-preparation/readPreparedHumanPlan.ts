import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieResult,
} from "@automovie/interface";

/** Settle the plan on its own receiver, or keep an already settled plan. */
export function readPreparedHumanPlan(
  plan: IAutoMovieMotionHumanActionPlan,
): IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, IAutoMovieMotionHumanActionPlan | null> {
  return plan.prepare === undefined ? { success: true, value: plan } : plan.prepare();
}
