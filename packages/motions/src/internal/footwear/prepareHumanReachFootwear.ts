import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieResult,
} from "@automovie/interface";

import { mapHumanActionPlan } from "../action-preparation/mapHumanActionPlan";
import type { HumanThreadInput } from "../apparel/overhead/HumanThreadInput";
import type { IHumanThreadMeasure } from "../apparel/overhead/IHumanThreadMeasure";
import { readHumanReachFootwear } from "./readHumanReachFootwear";
import { wardrobeFoot } from "./wardrobeFoot";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Place the seated footwear planner's stop intervals on the caller's clock.
 *
 * The hand fits the placed support clock: it stops at the opening and clears
 * at the custody transfer.
 */
export function prepareHumanReachFootwear(
  context: IAutoMovieMotionHumanActionContext,
  props: HumanThreadInput,
  clock: IHumanThreadMeasure,
): IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, null> {
  if (clock.clear >= clock.end)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "times",
      value: clock.clear,
      reason: "the raised foot still needs time to lower after the passage",
      fix: "place clear before the end of the action",
    });
  const bound = readHumanReachFootwear(context, props);
  if (!bound.success) return bound;
  const { context: staged, foot, hand, remove } = bound.value;
  const posed = wardrobeFoot(staged, foot, hand, remove, clock);
  if (!posed.success) return posed;
  const value = mapHumanActionPlan(posed.value, (plan) => ({
    ...plan,
    events: plan.events.map((key) => {
      switch (key.name) {
        case "footwearOpening":
          return { ...key, name: "opening" };
        case "footwearClear":
        case "footwearWorn":
          return { ...key, name: "clear" };
        default:
          return key;
      }
    }),
  }));
  return { ...posed, value };
}
