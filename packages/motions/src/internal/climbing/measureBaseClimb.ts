import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
} from "@automovie/interface";

import { prepareBaseClimbCourse } from "../action-preparation/prepareBaseClimbCourse";
import { readBaseClimbArrivals } from "./readBaseClimbArrivals";

/** Read the duration and limb contacts from the same course used by climb. */
export function measureBaseClimb(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.IMeasureClimb,
): IAutoMovieMotionHumanBase.IClimbMeasure {
  const prepared = prepareBaseClimbCourse(context, props, 0);
  if (!prepared.success && prepared.value === null) return { ...prepared, value: null };
  const plan = prepared.value!;
  return { ...prepared, value: { duration: plan.end, moves: readBaseClimbArrivals(plan).length } };
}
