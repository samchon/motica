import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFlight,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepare as prepareHumanFlightSwingPrepare } from "../airborne-motion/prepare-human-flight-swing/prepare";

/**
 * Time a rope swing before authoring its phases: when the hands let go and
 * when the feet land.
 */
export function flightSwung(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanFlight.IPendulum,
): IAutoMovieResult<IAutoMovieMotionHumanFlight.ISwung, IAutoMovieMotionError, null> {
  const measured = prepareHumanFlightSwingPrepare(context, props, 0);
  return measured.success ? { ...measured, value: measured.value.timing } : { ...measured, value: null };
}
