import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanPickUp,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanDominance } from "../../authoring/AutoMovieMotionHumanDominance";
import type { IPickUpInterceptResult } from "./pickUpIntercept";
import { planPickUpGrasp } from "./planPickUpGrasp";
import { resolvePickUpLift } from "./resolvePickUpLift";

/** Match the prop's incoming motion before the ordinary upright lift. */
export function planMovingPickUpGrasp(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanPickUp.IParams>,
  interception: IPickUpInterceptResult,
): IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, null> {
  const side: AutoMovieHumanSide = AutoMovieMotionHumanDominance.hand(
    context,
    context.params.hand,
  );
  const lift: ReturnType<typeof resolvePickUpLift> = resolvePickUpLift(context, side);
  if (!lift.success) return lift;
  const plan: ReturnType<typeof planPickUpGrasp> = planPickUpGrasp(context, side, lift.value, {
    type: "moving",
    interception,
  });
  const warnings: readonly IAutoMovieMotionError[] = [...(lift.warnings ?? []), ...(plan.warnings ?? [])];
  if (!plan.success) return warnings.length === 0 ? plan : { ...plan, warnings };
  if (plan.value === undefined) throw new Error("A moving grasp requires an intercept plan.");
  return warnings.length === 0 ? { success: true, value: plan.value } : { success: true, value: plan.value, warnings };
}
