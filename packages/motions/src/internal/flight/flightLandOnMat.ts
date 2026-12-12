import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanFlight,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareHumanFlightMatArrival } from "../airborne-motion/prepareHumanFlightMatArrival";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";

/**
 * Carry the first material arrival onto a finite mat's loaded response.
 */
export function flightLandOnMat<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanFlight.IMatArrival<Instant>,
): ReturnType<typeof prepareHumanFlightMatArrival> {
  const { phases, mat, land, frequency, travel } = props;
  const clock: IAutoMovieResult<Parameters<typeof prepareHumanFlightMatArrival>[1], IAutoMovieMotionError, null> =
    readHumanValidation(context, (): Parameters<typeof prepareHumanFlightMatArrival>[1] => ({
    start: phases.time(props.start),
    through: phases.time(props.through),
    end: phases.time(props.end),
    clockEnd: phases.end,
    mat,
    land,
    frequency,
    travel,
    }));
  return clock.success ? prepareHumanFlightMatArrival(context, clock.value) : clock;
}
