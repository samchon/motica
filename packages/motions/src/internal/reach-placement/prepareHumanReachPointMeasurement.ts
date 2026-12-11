import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanReach,
  IAutoMovieVector3,
} from "@automovie/interface";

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
  type Measured = IAutoMovieResult<IAutoMovieMotionHumanReach.IMeasured, IAutoMovieMotionError, null>;
  const measure: ReturnType<typeof prepareMeasuredPoint> = prepareMeasuredPoint(context, props);
  if (!measure.success) return (): Measured => measure;
  return (point: IAutoMovieVector3): Measured => ({
    ...measure, value: measure.value(point).measured,
  });
}
