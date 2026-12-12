import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareBaseSeatRide } from "../action-preparation/prepareBaseSeatRide";
import { prepareHumanPlan } from "../action-preparation/prepareHumanPlan";
import { prepareEnteredPose } from "../entry-support/prepareEnteredPose";
import { planHumanRide } from "../rider-placement/planHumanRide";
import { prepareBaseAstrideRide } from "../rider-placement/prepareBaseAstrideRide";

/**
 * Carry the body on something that moves under it: a rider on a saddle, a
 * driver or passenger on a seat, a person standing on a deck, a tread or two
 * horses' backs. The body keeps its place on the site and leans against the
 * site's starts, stops and turns.
 */
export function baseRide(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.IRide<string>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, IAutoMovieMotionHumanPreparedPart | null> {
  if (props.posture === "astride" && props.feet !== undefined)
    return prepareBaseAstrideRide(context, props, props.feet, (carried) =>
      prepareEnteredPose(context, props.phases.end, carried),
    );
  const plan: ReturnType<typeof planHumanRide> = planHumanRide(context, props);
  if (!plan.success)
    return { ...plan, value: plan.value === null ? null : prepareHumanPlan(plan.value) };
  if (props.posture !== "seat") return { ...plan, value: prepareHumanPlan(plan.value) };
  const seated: ReturnType<typeof prepareBaseSeatRide> = prepareBaseSeatRide(context, plan.value);
  return plan.warnings === undefined
    ? seated
    : { ...seated, warnings: [...plan.warnings, ...(seated.warnings ?? [])] };
}
