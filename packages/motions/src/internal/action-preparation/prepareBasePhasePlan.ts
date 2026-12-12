import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanPreparedPart,
} from "@automovie/interface";

import type { IBasePhaseKey } from "../phase-clock/IBasePhaseKey";
import { retimeBasePhasePlan } from "../phase-clock/retimeBasePhasePlan";
import type { IHumanPlan } from "./IHumanPlan";
import { prepareHumanPlan } from "./prepareHumanPlan";

/** Fit a monotone clock, mapping every source contact boundary in preparation. */
export function prepareBasePhasePlan(
  plan: IHumanPlan,
  keys: readonly IBasePhaseKey[],
  end: number,
  events: readonly IAutoMovieMotionEvent[],
  context: Pick<IAutoMovieMotionHumanActionContext, "subject" | "offset">,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const retimed: ReturnType<typeof retimeBasePhasePlan> = retimeBasePhasePlan(plan, keys, end, events, context);
  if (!retimed.success) return retimed;
  return { ...retimed, value: prepareHumanPlan(retimed.value) };
}
