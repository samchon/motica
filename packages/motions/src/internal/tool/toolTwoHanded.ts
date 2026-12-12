import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanLongTool,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareHumanPlan } from "../action-preparation/prepareHumanPlan";
import { readHumanActionPlan } from "../action-preparation/readHumanActionPlan";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { motionHumanLongTool } from "../tool-use/motionHumanLongTool";

/**
 * Plans repeated chops, swings, digs or rakes with a long tool.
 */
export function toolTwoHanded(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanLongTool.IParams,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const plan: ReturnType<typeof motionHumanLongTool> = motionHumanLongTool({ ...context, params: props });
  if (!plan.success) return plan;
  const placed: ReturnType<typeof readHumanActionPlan> = withContactWarnings(
    readHumanActionPlan(plan.value, context), plan,
  );
  if (!placed.success) return { ...placed, value: null };
  return { ...placed, value: prepareHumanPlan(placed.value) };
}
