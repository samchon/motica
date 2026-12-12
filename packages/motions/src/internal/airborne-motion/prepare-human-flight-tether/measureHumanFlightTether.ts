import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFlight,
} from "@automovie/interface";

import { prepareTether as prepareHumanFlightTetherPrepareTether } from "./prepareTether";

/** Measure the first downward turning point from the displayed entry at rest. */
export function measureHumanFlightTether(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanFlight.IMeasureTether,
): IAutoMovieMotionHumanFlight.ITetherMeasure {
  const tether = prepareHumanFlightTetherPrepareTether(context, props, 0);
  return tether.success ? { ...tether, value: tether.value.measure } : { ...tether, value: null };
}
