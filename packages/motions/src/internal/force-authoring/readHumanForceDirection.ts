import type {
  IAutoMovieResult,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanForce,
  IAutoMovieMotionHumanForceDirected,
  IAutoMovieMotionHumanPosture,
} from "@automovie/interface";

import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/**
 * Locate the impulse quadrant in the body's heading.
 *
 * Modeled on Godot `Basis::xform_inv` in `core/math/basis.h`
 * at `7c97c297793ce4711679491d34693a5719a79ebe`.
 */
export function readHumanForceDirection(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanForce.IDirectionProps,
): IAutoMovieResult<IAutoMovieMotionHumanForceDirected, IAutoMovieMotionError, null> {
  const { impulse }: IAutoMovieMotionHumanForce.IDirectionProps = props;
  const size: number = Math.hypot(impulse.x, impulse.z);
  if (size === 0)
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "impulse",
      value: impulse,
      feasible: null,
      reason: "a vertical or zero impulse has no heading on the floor",
      fix: "give the impulse a horizontal component",
    }], props.time);
  const observed: ReturnType<ReturnType<typeof prepareHumanBeneathObservation>> =
    prepareHumanBeneathObservation(context)(props.time ?? 0);
  if (!observed.success) return observed;
  const posture: IAutoMovieMotionHumanPosture = observed.value;
  const yaw: number = (posture.yaw * Math.PI) / 180;
  const left: number = impulse.x * Math.cos(yaw) - impulse.z * Math.sin(yaw);
  const ahead: number = impulse.x * Math.sin(yaw) + impulse.z * Math.cos(yaw);
  const degrees: number = (Math.atan2(left, ahead) * 180) / Math.PI;
  const angle: number = degrees === -180 ? 180 : degrees;
  const toward: IAutoMovieMotionHumanForceDirected["toward"] =
    Math.abs(angle) <= 45
      ? "front"
      : Math.abs(angle) >= 135
        ? "back"
        : angle > 0
          ? "left"
          : "right";
  return { ...observed, value: { toward, angle, size } };
}
