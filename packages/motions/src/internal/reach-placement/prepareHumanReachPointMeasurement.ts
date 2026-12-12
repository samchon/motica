import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanReach,
  IAutoMovieVector3,
} from "@automovie/interface";

import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type { IHumanReachMeasuring as IMeasuring } from "./IHumanReachMeasuring";
import {
  prepareHumanReachMeasuredPoint as prepareMeasuredPoint,
} from "./prepareHumanReachMeasuredPoint";

/**
 * Prepare the reach measurement of a world-space point, which has no frame for
 * a goal to align on.
 */
export function prepareHumanReachPointMeasurement(
  context: IAutoMovieMotionHumanActionContext,
  props: Omit<IMeasuring, "align">,
): (point: IAutoMovieVector3) => IAutoMovieResult<IAutoMovieMotionHumanReach.IMeasured, IAutoMovieMotionError, null> {
  type IMeasuredResult = IAutoMovieResult<IAutoMovieMotionHumanReach.IMeasured, IAutoMovieMotionError, null>;
  const measure: ReturnType<typeof prepareMeasuredPoint> = prepareMeasuredPoint(context, props);
  if (!measure.success) return (): IMeasuredResult => measure;
  return (point: IAutoMovieVector3): IMeasuredResult => {
    const result: ReturnType<typeof measure.value> = measure.value(point);
    return withContactWarnings(result.success
      ? { ...result, value: result.value.measured }
      : result, measure);
  };
}
