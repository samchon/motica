import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFoot,
  IAutoMovieMotionHumanLimits,
} from "@automovie/interface";

import { AutoMovieMotionHumanLimits } from "../../authoring/AutoMovieMotionHumanLimits";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import { forward } from "./forward";
import { prepareRocked } from "./prepareRocked";
import { turned } from "./turned";

/**
 * Turns a planted foot about its ball or heel and holds the turn to the
 * act's end. The chosen socket stays on the floor.
 */
export function footPivot<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanFoot.IPivot<Instant>,
): ReturnType<typeof turned<Instant>> {
  const joints: IAutoMovieMotionHumanLimits["joints"] =
    AutoMovieMotionHumanLimits.of(context).joints;
  const hip: IAutoMovieMotionHumanLimits.IRange | undefined = (
    props.side === "left" ? joints.leftUpperLeg : joints.rightUpperLeg
  )?.twist;
  // Positive twist is external rotation, the toes turned outward.
  const minimum: number = hip?.minimum ?? -Infinity;
  const maximum: number = hip?.maximum ?? Infinity;
  if (props.yaw < minimum || maximum < props.yaw)
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "yaw",
      value: props.yaw,
      feasible: {
        kind: "range",
        minimum: minimum === -Infinity ? null : minimum,
        maximum: maximum === Infinity ? null : maximum,
        unit: "degrees",
      },
      reason: `a ${props.yaw} degree pivot is beyond the hip's rotation range`,
      fix: "turn the pelvis with the foot (Trunk.turn) or ask for less",
    }], 0, context.entry.feet[props.side].ankle);
  const start: number = props.phases.time(props.start);
  const end: number = props.phases.time(props.end);
  const window: ReturnType<typeof forward> = forward(context, props.end, start, end);
  if (!window.success) return window;
  const back: number | undefined =
    props.back === undefined ? undefined : props.phases.time(props.back);
  if (back !== undefined) {
    const returns: ReturnType<typeof forward> = forward(context, props.back!, end, back);
    if (!returns.success) return returns;
  }
  // The heel rises over the ball only: a heel pivot keeps the heel down.
  const heel: number = props.heel ?? 0;
  const ankle: IAutoMovieMotionHumanLimits.IRange | undefined = (
    props.side === "left" ? joints.leftFoot : joints.rightFoot
  )?.flexion;
  const room: number =
    props.point !== "ball"
      ? 0
      : ankle === undefined
        ? Infinity
        : -ankle.minimum;
  if (heel < 0 || room < heel)
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "heel",
      value: heel,
      feasible: {
        kind: "range",
        minimum: 0,
        maximum: room === Infinity ? null : room,
        unit: "degrees",
      },
      reason:
        props.point !== "ball"
          ? "a heel rises over the ball, not while the foot turns on its heel"
          : `a ${heel} degree heel rise is beyond the ankle's ${room.toFixed(0)} degree plantar flexion`,
      fix:
        props.point !== "ball"
          ? "pivot on the ball, or leave the heel down"
          : "ask for a smaller rise",
    }], start, context.entry.feet[props.side].ankle);
  // +X is the body's left, so a left foot turns outward with +yaw about +Y
  // and a right foot with -yaw.
  const outward: number = props.side === "left" ? 1 : -1;
  // The turn and the heel's rise grow on minimum-jerk progress to `end` and
  // hold, or are undone by `back`.
  const stops = {
    start,
    peak: end,
    fall: end,
    end: back ?? end,
  };
  return turned(context, props, {
    command: "AutoMovieMotionHumanFoot.pivot",
    axis: "heading",
    stops: [start, end, ...(back === undefined ? [] : [back]), props.phases.end],
    turn: prepareRocked(outward, props.yaw, stops),
    ...(heel === 0 ? {} : { pitch: prepareRocked(-1, heel, stops) }),
  });
}
