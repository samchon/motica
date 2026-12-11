import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFlight,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { HUMAN_CHANNEL_ORDER } from "../action-channels/HUMAN_CHANNEL_ORDER";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import type { IFlightRotationTurn } from "../airborne-motion/IFlightRotationTurn";
import type { IFlightRotationWindow } from "../airborne-motion/IFlightRotationWindow";
import { prepareHumanFlightRotation } from "../airborne-motion/prepareHumanFlightRotation";
import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";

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
  const { start, end }: IFlightRotationWindow = clock.value;
  const rotation: ReturnType<typeof prepareHumanFlightRotation> =
    prepareHumanFlightRotation(context, props, clock.value);
  if (rotation.value === null) return noHumanMotionValue(rotation);
  const turn: IFlightRotationTurn = rotation.value;
  const value: IAutoMovieMotionHumanPreparedPart = prepareHumanPart({
    tracks: [{
      type: "posture",
      name: `flightRotate:${start}:${end}`,
      slot: 0,
      start,
      end: turn.end,
      over: true,
      channels: HUMAN_CHANNEL_ORDER,
      driven: HUMAN_CHANNEL_ORDER,
      read: turn.read,
    }],
    events: rotation.success ? [
      { name: "closed", time: turn.closed },
      { name: "apex", time: turn.apex },
      { name: "opened", time: turn.open },
    ].sort((a, b): number => a.time - b.time) : [],
    ...(rotation.success ? { ends: { kind: "airborne" as const } } : {}),
    flights: 1,
  });
  return { ...rotation, value };
}
