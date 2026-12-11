import { withContactWarnings } from "../partner-contact/withContactWarnings";
import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanGrip,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";
import { prepareHumanFrame } from "../reference-frames/prepareHumanFrame";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/** Resolve the chosen bar point in affordance-local metres. */
export function alongGrip<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanGrip.IOn<Instant>,
  affordance: IAutoMovieAffordance,
  frame: (time: number) => IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null>,
  start: number,
  along: number | "nearest",
): IAutoMovieResult<number, IAutoMovieMotionError, null> {
  const length: number | undefined = affordance.length;
  if (length === undefined || length <= 0)
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "along",
      value: along,
      reason: `the affordance ${affordance.id} has no positive bar length`,
      fix: "choose an affordance with a length, or omit along",
    }], start);
  if (along !== "nearest") {
    if (along >= 0 && along <= 1)
      return { success: true, value: (along - 0.5) * length };
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "along",
      value: along,
      feasible: { kind: "range", minimum: 0, maximum: 1, unit: "" },
      reason: "the share along the bar must be between its two ends",
      fix: "give a share from 0 to 1",
    }], start);
  }
  const beneath: IAutoMovieMotionHumanActionContext =
    props.beneath === undefined
      ? context
      : { ...context, beneath: [...(context.beneath ?? []), props.beneath] };
  const posture: ReturnType<ReturnType<typeof prepareHumanBeneathObservation>> =
    prepareHumanBeneathObservation(beneath)(start);
  if (!posture.success) return posture;
  const observed: ReturnType<typeof frame> = prepareHumanFrame(beneath, {
    type: "link",
    link: `${props.side}UpperArm`,
  })((): typeof posture.value => posture.value).at(start);
  if (!observed.success) return withContactWarnings(observed, posture);
  const shoulder: IAutoMovieVector3 = observed.value.position;
  const placed: ReturnType<typeof frame> = frame(start);
  if (!placed.success) return withContactWarnings(placed, posture, observed);
  const site: IAutoMovieRigidTransform = placed.value;
  const axis: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    site.rotation,
    { x: 1, y: 0, z: 0 },
  );
  // Godot 7c97c297793ce4711679491d34693a5719a79ebe, core/math/geometry_3d.h,
  // get_closest_point_to_segment, expressed in metres about the bar's centre.
  const value: number = Math.max(
    -length / 2,
    Math.min(
      length / 2,
      AutoMovieEngineVector3.dot(
        AutoMovieEngineVector3.subtract(shoulder, site.position),
        axis,
      ),
    ),
  );
  return withContactWarnings({ ...placed, value }, posture, observed);
}
