import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanGuard,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedCurve,
  IAutoMovieMotionHumanPreparedLimb,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMoviePose,
} from "@automovie/interface";

import { AutoMovieMotionHumanPose } from "../../authoring/AutoMovieMotionHumanPose";
import { prepareHumanGoalLimb } from "../action-preparation/prepareHumanGoalLimb";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { prepareFitHumanLimb } from "../arm-pose-planning/prepareFitHumanLimb";
import { prepareHumanGuard } from "../body-kinematics/prepareHumanGuard";
import type { IHumanShownGoalKey } from "../prepared-tracks/IHumanShownGoalKey";
import {
  prepareHumanStopScalarCurve,
} from "../prepared-tracks/prepareHumanStopScalarCurve";
import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";
import type { IHumanGuardKey } from "./IHumanGuardKey";
import { readHumanGuardFitTimes } from "./readHumanGuardFitTimes";
import { readHumanGuardStance } from "./readHumanGuardStance";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/** Keep the hands at their authored guard targets through the window. */
export function prepareHumanGuardHold<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanGuard.IHold<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const start: number = props.phases.time(props.start);
  const end: number = props.phases.time(props.end);
  const ready: number =
    props.ready === undefined ? start : props.phases.time(props.ready);
  if (end <= start)
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "to",
      value: props.end,
      feasible: {
        kind: "range",
        minimum: start,
        maximum: null,
        unit: "s",
        open: "minimum",
      },
      reason: `the guard ends at ${end} s, not after it starts at ${start} s`,
      fix: "end the guard at an instant after the one it starts at",
    }], start);
  const instant: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("ready", ready, {
    kind: "range", minimum: start, maximum: end, unit: "s",
  });
  if (!instant.success) return humanValidationFailure(context, instant.errors, start);
  const sides: readonly AutoMovieHumanSide[] = props.sides ?? ["left", "right"];
  if (sides.length === 0)
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "sides",
      value: sides,
      reason: "the guard holds no arm",
      fix: "name at least one arm, or hold both by leaving sides out",
    }], start);
  const beneath: readonly IAutoMovieMotionHumanPreparedPart[] =
    context.beneath ?? [];
  const read: ReturnType<typeof prepareHumanBeneathObservation> =
    beneath.length === 0
      ? (): ReturnType<typeof read> => ({ success: true, value: context.entry.posture })
      : prepareHumanBeneathObservation(context, props.phases.end);
  const guard: ReturnType<typeof prepareHumanGuard> = prepareHumanGuard(
    context.body,
    props.lead ?? readHumanGuardStance(context).lead,
    props.style,
  );
  const resolve: (posture: IAutoMovieMotionHumanPosture) => IAutoMoviePose =
    AutoMovieMotionHumanPose.prepareResolve(context, context.entry.pose);
  const keys: IHumanGuardKey[] = [];
  const warnings: IAutoMovieMotionError[] = [];
  const errors: IAutoMovieMotionError[] = [];
  for (const time of readHumanGuardFitTimes(beneath, start, end)) {
    const sample: ReturnType<typeof read> = read(time);
    warnings.push(...(sample.warnings ?? []));
    if (!sample.success) {
      errors.push(...sample.errors);
      continue;
    }
    const posture: IAutoMovieMotionHumanPosture = { ...sample.value, limbs: {} };
    keys.push({
      type: time === start || time === end ? "stop" : "pass",
      time, posture, pose: resolve(posture), goals: guard(posture),
    });
  }
  if (errors.length !== 0) return { success: false, value: null, errors, warnings };
  const weight: IAutoMovieMotionHumanPreparedCurve | undefined = ready === start
    ? undefined
    : prepareHumanStopScalarCurve(
        { type: "stop", time: start, value: 0 },
        { type: "stop", time: ready, value: 1 },
      );
  const tracks: IAutoMovieMotionHumanPreparedTrack[] = [];
  for (const side of sides) {
    const limb: "leftArm" | "rightArm" = side === "left" ? "leftArm" : "rightArm";
    const fit: ReturnType<typeof prepareFitHumanLimb> = prepareFitHumanLimb(context.body, limb);
    const shown: IHumanShownGoalKey[] = [];
    for (const [index, key] of keys.entries()) {
      context.work?.({ kind: "fit", operation: "fitHumanLimb", command: "AutoMovieMotionHumanGuard.hold" });
      const fitted: ReturnType<typeof fit> = fit(
        key.pose, key.goals[limb], [], undefined, undefined, context.offset + key.time,
      );
      function locate(error: IAutoMovieMotionError): IAutoMovieMotionError {
        const axis: string = `keys[${index}].${error.axis}`;
        const performer: string = error.performer || context.subject;
        return {
          ...error,
          axis,
          path: axis,
          performer,
          location: { ...error.location, subject: performer },
        };
      }
      warnings.push(...(fitted.warnings?.map(locate) ?? []));
      if (!fitted.success)
        return { ...fitted, warnings, errors: fitted.errors.map(locate) };
      if (fitted.value.seed === null)
        return withContactWarnings(humanValidationFailure(context, [{
          kind: "reach",
          axis: `keys[${index}].goal`,
          value: key.goals[limb].point,
          reason: `the ${limb} took no swivel at its guard key`,
          fix: "move the goal within the limb's reach, off its root",
        }], key.time, key.goals[limb].point), { warnings });
      shown.push({ type: key.type, time: key.time, posture: key.posture, pose: fitted.value.pose });
    }
    const track: IAutoMovieMotionHumanPreparedLimb = prepareHumanGoalLimb(
      context, limb, beneath.length === 0 ? undefined : context.body.surfaces.regions.face.bone,
      shown, start, end,
    );
    tracks.push(weight === undefined ? track : { ...track, weight });
  }
  return withContactWarnings({ success: true, value: prepareHumanPart({ tracks }) }, { warnings });
}
