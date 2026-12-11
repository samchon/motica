import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { preparePickUpPostureShoulder } from "../../prop-handling/preparePickUpPostureShoulder";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Prepare the check that refuses a wrist goal beyond the straight arm's reach
 * from its shoulder in a posture.
 * Parameter context: The action's context.
 * Parameter side: The arm.
 * Returns: At a posture the arm reaches from, the wrist check, which refuses
 * when the goal is farther than the upper arm and forearm together: the person
 * bends or steps closer first.
 */
export function prepareReachable(
  context: IAutoMovieMotionHumanActionContext<object>,
  side: AutoMovieHumanSide,
): (
  posture: IAutoMovieMotionHumanPosture,
) => (wrist: IAutoMovieVector3, filmTime?: number) => IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  const shoulder: ReturnType<typeof preparePickUpPostureShoulder> =
    preparePickUpPostureShoulder(context, side);
  const limit: number =
    context.body.measure.upperArm + context.body.measure.forearm;
  return (
    posture: IAutoMovieMotionHumanPosture,
  ): ((wrist: IAutoMovieVector3, filmTime?: number) => IAutoMovieResult<undefined, IAutoMovieMotionError, null>) => {
    const from: IAutoMovieVector3 = shoulder(posture);
    return (wrist: IAutoMovieVector3, filmTime?: number): IAutoMovieResult<undefined, IAutoMovieMotionError, null> => {
      const distance: number = AutoMovieEngineVector3.length(
        AutoMovieEngineVector3.subtract(wrist, from),
      );
      if (distance > limit + 1e-6)
        return refuseHumanMotion({
          kind: "reach",
          axis: "prop",
          value: distance,
          feasible: { kind: "range", minimum: 0, maximum: limit, unit: "m" },
          reason: `${context.subject}: the grip lies ${distance.toFixed(3)} m from the ${side} shoulder, beyond the arm's ${limit.toFixed(3)} m; bend or step closer first`,
          fix: "bend or step closer first",
        }, filmTime ?? context.offset, wrist);
      return { success: true, value: undefined };
    };
  };
}
