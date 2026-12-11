import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMotionSampling,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import { DOWN } from "../reference-frames/DOWN";
import { FORWARD } from "../reference-frames/FORWARD";
import { UP } from "../reference-frames/UP";
import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";
import type { IBaseHangingSwingPlan } from "../suspension-exercise/IBaseHangingSwingPlan";
import { prepareBaseHangingSwingPlan as prepareSwing } from "../suspension-exercise/prepareBaseHangingSwingPlan";
import { prepareHumanPlan } from "./prepareHumanPlan";

/** Sample the exact elliptic pendulum on the authored window. */
export function prepareBaseHangingSwing<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.ISwing<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  return placeBaseHangingSwing(context, props, (end) =>
    prepareSwing(context, props, end),
  );
}

/** Place a bound pendulum on terms of the author's clock. */
export function placeBaseHangingSwing<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.ISwingWindow<Instant>,
  read: (end: number) => IAutoMovieResult<IBaseHangingSwingPlan, IAutoMovieMotionError, null>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const { phases } = props;
  const start: number = phases.time(props.start);
  const end: number = phases.time(props.end);
  if (!(0 <= start && start < end && end === phases.end))
    return humanValidationFailure(context, [{
      kind: "parameter", axis: "end", value: end,
      reason: "the pendulum's crossings need an action ending at the swing boundary",
      fix: "end the action at the last swing second",
    }], start);
  if ((props.keys?.length ?? 0) !== 0)
    return humanValidationFailure(context, [{
      kind: "affordance", axis: "keys", value: props.keys,
      reason: "the elliptic clock uses the displayed shape's constant inertia",
      fix: "keep the displayed shape throughout this swing",
    }], start);
  if (props.draw !== undefined && start === 0)
    return humanValidationFailure(context, [{
      kind: "parameter", axis: "start", value: start,
      reason: "the controlled draw needs time before the swing starts",
      fix: "place the passive swing after a positive draw interval",
    }], start);
  const prepared: ReturnType<typeof read> = read(end);
  if (!prepared.success) return prepared;
  const { profile, pivot, axis, opening, supports, admitEnd }: IBaseHangingSwingPlan = prepared.value;
  const admitted: ReturnType<typeof admitEnd> = admitEnd(end);
  const warnings: IAutoMovieMotionError[] = [...(prepared.warnings ?? []), ...(admitted.warnings ?? [])];
  if (!admitted.success) return withWarnings(admitted);
  const amplitude: number = profile.at(0).value;
  if (props.draw === undefined && Math.abs(Math.abs(opening) - amplitude) > AutoMovieEngineFilmTolerance.REFINEMENT_ANGLE)
    return withWarnings(humanValidationFailure(context, [{
      kind: "parameter", axis: "amplitude", value: amplitude,
      reason: "the displayed body must begin at the requested turning angle",
      fix: "enter hanging at that turning point",
    }], start));
  const reading: ReturnType<ReturnType<typeof prepareHumanBeneathObservation>> =
    prepareHumanBeneathObservation(context)(0);
  warnings.push(...(reading.warnings ?? []));
  if (!reading.success) return withWarnings(reading);
  const pose: IAutoMovieMotionHumanPosture = reading.value;
  const rotation = AutoMovieEngineQuaternion.prepareAxisAngle(axis);
  const direction: ReturnType<typeof drawSign> = props.draw === undefined
    ? { success: true, value: Math.sign(opening) }
    : drawSign(context, axis, pose, props.draw);
  if (!direction.success) return withWarnings(direction);
  const sign: number = direction.value;
  const baseline: number = props.draw === undefined ? sign * amplitude : opening;
  const draw = props.draw === undefined ? undefined : AutoMovieEngineMotionSampling.prepareMinimumJerk().share;
  const terminal: IAutoMovieMotionHumanPosture = turned(end);
  const events: IAutoMovieMotionEvent[] = [];
  for (let i: number = 0; ; i++) {
    const time: number = start + (i / 2 + 0.25) * profile.period;
    if (time > end) break;
    events.push({ name: `bottom${i + 1}`, time });
  }
  if (props.release === true) events.push({ name: "release", time: end });
  const value: IAutoMovieMotionHumanPreparedPart = prepareHumanPlan({
    end,
    events,
    contacts: supports.map((support) => ({ ...support, start: 0, end: 1 })),
    hands: ["left", "right"],
    base: { kind: props.release === true ? "airborne" : "hanging" },
    posture: (t): IAutoMovieMotionHumanPosture =>
      t <= 0 ? pose : t >= end ? terminal : turned(t),
  });
  return withWarnings({ success: true, value });

  function withWarnings(
    result: IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null>,
  ): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
    return warnings.length === 0 ? result : { ...result, warnings };
  }

  function turned(t: number): IAutoMovieMotionHumanPosture {
    const angle: number = t >= start
      ? sign * profile.at(t - start).value - baseline
      : draw === undefined ? 0 : (sign * amplitude - opening) * draw(t / start);
    return {
      ...pose,
      rotation: {
        about: pivot,
        turn: rotation(angle),
      },
    };
  }
}

/** Choose the hinge direction that carries the body toward its heading. */
function drawSign(
  context: IAutoMovieMotionHumanActionContext,
  axis: IAutoMovieVector3,
  pose: IAutoMovieMotionHumanPosture,
  draw: "forward" | "backward",
): IAutoMovieResult<number, IAutoMovieMotionError, null> {
  const heading: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    AutoMovieEngineQuaternion.prepareAxisAngle(UP)(pose.yaw),
    FORWARD,
  );
  const forward: number = AutoMovieEngineVector3.dot(
    heading,
    AutoMovieEngineVector3.cross(axis, DOWN),
  );
  if (Math.abs(forward) <= Math.sin(
    AutoMovieEngineFilmTolerance.REFINEMENT_ANGLE * AutoMovieEngineQuaternion.DEG2RAD,
  ))
    return humanValidationFailure(context, [{
      kind: "base", axis: "draw", value: draw,
      reason: "the athlete's heading is along the hinge and has no draw side",
      fix: "face across the bar before beginning the draw",
    }], 0, pose.root);
  return { success: true, value: Math.sign(forward) * (draw === "forward" ? 1 : -1) };
}
