import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFlight,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IFlightRotationWindow } from "../airborne-motion/IFlightRotationWindow";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { flightPrepareRotate } from "./flightPrepareRotate";

/**
 * Fly with somersaults and twists: leave, close into a shape, open and touch.
 */
export function flightRotate<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanFlight.IRotate<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, IAutoMovieMotionHumanPreparedPart | null> {
  const clock: IAutoMovieResult<IFlightRotationWindow, IAutoMovieMotionError, null> =
    readHumanValidation(context, (): IFlightRotationWindow => ({
      start: props.phases.time(props.start),
      end: props.phases.time(props.end),
      ...(props.closed === undefined
        ? {}
        : { closed: props.phases.time(props.closed) }),
      ...(props.open === undefined
        ? {}
        : { open: props.phases.time(props.open) }),
    }));
  if (!clock.success) return clock;
  const prepared: ReturnType<typeof flightPrepareRotate> =
    flightPrepareRotate(context, props, clock.value);
  return prepared.success ? { ...prepared, value: prepared.value.part } : prepared;
}
