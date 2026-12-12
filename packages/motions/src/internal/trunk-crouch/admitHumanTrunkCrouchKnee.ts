import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanTrunk,
  IAutoMovieMotionHumanTrunkKnee,
} from "@automovie/interface";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";


/**
 * Refuse a knee depth's own domain: a knee flexion that is not positive, and
 * the travel back or the planted legs that only a depth in metres reads.
 */
export function admitHumanTrunkCrouchKnee(
  props: IAutoMovieMotionHumanTrunk.ICrouch<string>,
  knee: IAutoMovieMotionHumanTrunkKnee,
  filmTime?: number,
): IAutoMovieResult<null, IAutoMovieMotionError, null> {
  if (knee.degrees <= 0)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "depth.degrees",
      value: knee.degrees,
      feasible: {
        kind: "range",
        minimum: 0,
        maximum: null,
        unit: "degrees",
        open: "minimum",
      },
      reason: `a knee flexion of ${knee.degrees} degrees is not positive`,
      fix: "give the knee's flexion at the lowest pose in positive degrees",
    }, filmTime);
  if (props.back !== undefined)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "back",
      value: props.back,
      reason:
        "a knee depth places the hips over the ankles by the legs' own geometry",
      fix: "omit back, or give the depth in metres",
    }, filmTime);
  if (props.legs !== undefined && props.legs.length !== 2)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "legs",
      value: props.legs,
      reason: "a knee depth bends both legs together",
      fix: "omit legs, or give the depth in metres",
    }, filmTime);
  return { success: true, value: null };
}
