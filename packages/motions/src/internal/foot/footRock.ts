import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFoot,
  IAutoMovieMotionHumanLimits,
} from "@automovie/interface";

import { AutoMovieMotionHumanLimits } from "../../authoring/AutoMovieMotionHumanLimits";
import { prepareRocked } from "./prepareRocked";
import { turned } from "./turned";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/**
 * Raises a planted foot's heel over its ball, or its toes over its heel, by
 * an angle and sets it flat again over a window, the other end staying where
 * it was on the floor.
 */
export function footRock<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanFoot.IRock<Instant>,
): ReturnType<typeof turned<Instant>> {
  const joints: IAutoMovieMotionHumanLimits["joints"] =
    AutoMovieMotionHumanLimits.of(context).joints;
  const ankle: IAutoMovieMotionHumanLimits.IRange | undefined = (
    props.side === "left" ? joints.leftFoot : joints.rightFoot
  )?.flexion;
  // A heel raised over the ball plantar-flexes the ankle (negative
  // flexion); toes raised over the heel dorsiflex it (positive).
  const room: number =
    ankle === undefined
      ? Infinity
      : props.point === "ball"
        ? -ankle.minimum
        : ankle.maximum;
  if (props.angle < 0 || room < props.angle)
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "angle",
      value: props.angle,
      feasible: {
        kind: "range",
        minimum: 0,
        maximum: room === Infinity ? null : room,
        unit: "degrees",
      },
      reason: `a ${props.angle} degree rock about the ${props.point} is beyond the ankle's ${room.toFixed(0)} degree ${props.point === "ball" ? "plantar flexion" : "dorsiflexion"}`,
      fix: "ask for a smaller angle",
    }]);
  // Toes up is positive pitch: the heel raised over the ball pitches the
  // toes down, the toes raised over the heel pitch them up.
  const sign: number = props.point === "ball" ? -1 : 1;
  const start: number = props.phases.time(props.start);
  const end: number = props.phases.time(props.end);
  const peak: number =
    props.peak === undefined
      ? (start + end) / 2
      : props.phases.time(props.peak);
  const fall: number =
    props.holdEnd === undefined ? peak : props.phases.time(props.holdEnd);
  if (peak < start || fall < peak || end < fall || end <= start)
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: props.holdEnd === undefined ? "peak" : "until",
      value: props.holdEnd ?? props.peak ?? null,
      reason: `the rock's instants must run from, peak, until, to in order over a window that runs forward`,
      fix: "name a peak and an until inside the window, in order",
    }], start);
  return turned(context, props, {
    command: "AutoMovieMotionHumanFoot.rock",
    axis: "pitch",
    stops: [start, peak, fall, end],
    turn: prepareRocked(sign, props.angle, { start, peak, fall, end }),
  });
}
