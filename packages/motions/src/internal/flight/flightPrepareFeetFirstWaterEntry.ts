import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFlight,
} from "@automovie/interface";

import { prepareHumanFlightFeetFirstImmersion } from "../airborne-motion/prepareHumanFlightFeetFirstImmersion";
import { waterEntrySupport } from "./waterEntrySupport";

/**
 * Prepare a feet-first crossing and its dry-to-immersed display.
 */
export function flightPrepareFeetFirstWaterEntry(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanFlight.IFeetFirstWaterEntry,
): ReturnType<typeof prepareHumanFlightFeetFirstImmersion> {
  return prepareHumanFlightFeetFirstImmersion(context, props, () =>
    waterEntrySupport(context, props.support),
  );
}
