import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareHumanPlan } from "../action-preparation/prepareHumanPlan";
import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";
import { planHumanHang } from "../suspension-exercise/planHumanHang";

/**
 * Hang the body on its hand and foot holds and carry it from stance to
 * stance: climbing a ladder, a rope, a tree or a wall, crossing monkey bars
 * or a level rope, or moving a seated body to another seat through its feet
 * (a stand-pivot transfer, the pelvis bearing on each seat in turn). Each new
 * hold takes weight before the old one lets go.
 */
export function baseHang(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.IHang<string>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, IAutoMovieMotionHumanPreparedPart | null> {
  const prepared = planHumanHang(context, props);
  const plan = prepared.value;
  return plan === null
    ? noHumanMotionValue(prepared)
    : { ...prepared, value: prepareHumanPlan(plan) };
}
