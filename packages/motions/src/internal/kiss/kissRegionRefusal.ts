import type { IAutoMovieMotionError, IAutoMovieMotionHumanKiss } from "@automovie/interface";


/**
 * Name a head command's reach refusal on the kiss's own axis.
 *
 * The kiss writes the head command's `goal.target` from its `region`, so a
 * head point the spine and the neck cannot bring to that goal is the kiss's
 * region out of reach; the author repairs it where the partner stands, not in
 * a goal the kiss never exposes. The miss stays in the reason and every other
 * error passes unchanged.
 *
 * @param error The head command's finding.
 * @param region The kiss's region.
 * @returns The refusal on `region`, or `error` itself.
 */
export function kissRegionRefusal(
  error: IAutoMovieMotionError,
  region: IAutoMovieMotionHumanKiss.IParams["region"],
): IAutoMovieMotionError {
  if (
    error.kind !== "reach" ||
    error.axis !== "goal.target"
  )
    return error;
  return {
    ...error,
    axis: "region",
    path: "region",
    value: region,
    reason: `the partner's ${region} is out of the lips' reach: ${error.reason}`,
    fix: "bring the partner nearer, or step closer first",
  };
}
