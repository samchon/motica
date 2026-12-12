import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanUseTool,
  IAutoMovieResult,
} from "@automovie/interface";

import { placeHumanActionResult } from "../action-preparation/placeHumanActionResult";
import { prepareHumanPlan } from "../action-preparation/prepareHumanPlan";
import { motionHumanToolCycles } from "../tool-use/motionHumanToolCycles";

/**
 * Plans the approach, strokes and return of a held one-handed tool.
 */
export function toolCycles(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanUseTool.IParams,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, IAutoMovieMotionHumanPreparedPart | null> {
  const plan: ReturnType<typeof motionHumanToolCycles> = motionHumanToolCycles({ ...context, params: props });
  const placed: ReturnType<typeof placeHumanActionResult> = placeHumanActionResult(plan, context);
  if (placed.success) return { ...placed, value: prepareHumanPlan(placed.value) };
  return {
    ...placed,
    value: placed.value === null ? null : prepareHumanPlan(placed.value),
  };
}
