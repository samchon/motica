import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanProxemics,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/**
 * Where to stop: the floor point for the feet's midpoint so the front of the
 * chest is `gap` short of the target along the line from the start.
 * Parameter context: The action opening at which the direction is read.
 * Parameter gap: The gap, metres.
 * Parameter chest: How far the front of the chest stands ahead of the feet's
 * midpoint, metres.
 * Returns: The reader of the feet's midpoint now and the target point, world
 * metres: the stop point on the floor and the heading to face, degrees.
 */
export function prepareHumanStandoff(
  context: Pick<IAutoMovieMotionHumanActionContext, "offset"> &
    Partial<Pick<IAutoMovieMotionHumanActionContext, "subject">>,
  gap: number,
  chest: number,
): (
  from: IAutoMovieVector3,
  target: IAutoMovieVector3,
) => IAutoMovieResult<IAutoMovieMotionHumanProxemics.IStopResult, IAutoMovieMotionError, null> {
  const back: number = gap + chest;
  return (
    from: IAutoMovieVector3,
    target: IAutoMovieVector3,
  ): IAutoMovieResult<IAutoMovieMotionHumanProxemics.IStopResult, IAutoMovieMotionError, null> => {
    const dx: number = target.x - from.x;
    const dz: number = target.z - from.z;
    const d: number = Math.hypot(dx, dz);
    if (d < 1e-9)
      return humanValidationFailure(context, [{
        kind: "reach",
        axis: "target",
        value: null,
        reason:
          "An approach needs a target away from where the performer stands",
        fix: "aim the approach at a target that is not where the performer stands",
      }], 0, target);
    const now: number = d - chest;
    if (now < gap - 1e-9)
      return humanValidationFailure(context, [{
        kind: "parameter",
        axis: "at",
        value: gap,
        feasible: now <= 0 ? null : {
          kind: "range", minimum: 0, maximum: now, open: "minimum", unit: "m",
        },
        reason: `the target is ${now.toFixed(3)} m from the chest, nearer than the requested gap ${gap.toFixed(3)} m`,
        fix: now <= 0
          ? "walk away from the target first"
          : "request a gap no larger than the present distance, or walk away from the target first",
      }], 0, target);
    return {
      success: true,
      value: {
        at: {
          x: target.x - (dx / d) * back,
          y: 0,
          z: target.z - (dz / d) * back,
        },
        yaw: (Math.atan2(dx, dz) * 180) / Math.PI,
      },
    };
  };
}
