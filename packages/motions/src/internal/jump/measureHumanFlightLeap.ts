import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFlight,
} from "@automovie/interface";

import { prepareSeatedLeap } from "./prepareSeatedLeap";

/** Measure the release and its next descending floor crossing. */
export function measureHumanFlightLeap(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanFlight.IMeasureLeap,
): IAutoMovieMotionHumanFlight.ILeapMeasure {
  const measured = prepareSeatedLeap(context, props);
  return measured.success ? { ...measured, value: measured.value.measure } : measured;
}
