import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanReach,
} from "@automovie/interface";

import { prepareHumanReachMeasurementFrame } from "./prepareHumanReachMeasurementFrame";

/** Prepare the reach measurement at a supplied frame target. */
export function prepareHumanReachMeasurement(
  context: IAutoMovieMotionHumanActionContext,
  props: Omit<IAutoMovieMotionHumanReach.IMeasure, "time">,
): (t: number) => IAutoMovieResult<IAutoMovieMotionHumanReach.IMeasured, IAutoMovieMotionError, null> {
  type IMeasuredResult = IAutoMovieResult<IAutoMovieMotionHumanReach.IMeasured, IAutoMovieMotionError, null>;
  const read: ReturnType<typeof prepareHumanReachMeasurementFrame> =
    prepareHumanReachMeasurementFrame(context, props);
  return (t: number): IMeasuredResult => {
    const result: ReturnType<typeof read> = read(t);
    return result.success ? { ...result, value: result.value.measured } : result;
  };
}
