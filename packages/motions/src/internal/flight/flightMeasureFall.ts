import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFlight,
} from "@automovie/interface";

import { prepareFallAt } from "./prepareFallAt";

/**
 * Measure opening and touchdown from the exit, in seconds.
 */
export function flightMeasureFall(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanFlight.IMeasureFall,
): IAutoMovieMotionHumanFlight.IFallMeasure {
  const fall: ReturnType<typeof prepareFallAt> = prepareFallAt(context, props, 0);
  return fall.success ? { ...fall, value: fall.value.path.measure } : { ...fall, value: null };
}
