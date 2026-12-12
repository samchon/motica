import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareHumanPlan } from "../action-preparation/prepareHumanPlan";
import { admitExpectedHumanBase } from "../entry-support/expectHumanBase";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { planHumanTravel } from "../locomotion/planHumanTravel";

/**
 * Walk or run a route between two instants of the act: standing still at the
 * entry until `from`, stepping from `from`, and at rest on the arrival frame
 * from the route's end to the phases' end.
 */
export function baseTravel<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.ITravel<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, IAutoMovieMotionHumanPreparedPart | null> {
  const entered: ReturnType<typeof admitExpectedHumanBase> = admitExpectedHumanBase(context, "standing");
  if (!entered.success) return entered;
  const prepared: IAutoMovieResult<ReturnType<typeof planHumanTravel<Instant>>, IAutoMovieMotionError, null> = readHumanValidation(context, () => planHumanTravel(context, props));
  if (!prepared.success) return prepared;
  const plan: ReturnType<typeof planHumanTravel<Instant>> = prepared.value;
  if (!plan.success && plan.value === null) return { ...plan, value: null };
  return { ...plan, value: prepareHumanPlan(plan.value!) };
}
