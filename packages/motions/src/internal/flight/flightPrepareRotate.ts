import type {
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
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

/** Share the judged angular trajectory between measurement and playback. */
export function flightPrepareRotate(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanFlight.IMeasureRotate,
  window?: IFlightRotationWindow,
): IAutoMovieResult<IAutoMovieMotionHumanFlight.IPreparedRotate, IAutoMovieMotionError, IAutoMovieMotionHumanPreparedPart | null> {
  const start: number = window?.start ?? props.release ?? 0;
  const rotation: ReturnType<typeof prepareHumanFlightRotation> =
    prepareHumanFlightRotation(context, props, "play", window);
  if (rotation.value === null) return noHumanMotionValue(rotation);
  const turn: IFlightRotationTurn = rotation.value;
  const value: IAutoMovieMotionHumanPreparedPart = prepareHumanPart({
    tracks: [{
      type: "posture",
      name: `flightRotate:${start}:${window?.end ?? turn.end}`,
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
    ].sort((a: IAutoMovieMotionEvent, b: IAutoMovieMotionEvent): number => a.time - b.time) : [],
    ...(rotation.success ? { ends: { kind: "airborne" as const } } : {}),
    flights: 1,
  });
  return rotation.success
    ? { ...rotation, value: { measure: turn.measure, part: value } }
    : { ...rotation, value };
}
