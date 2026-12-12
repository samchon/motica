import type { IAutoMovieMotionError, IAutoMovieMotionHumanPerformanceState, IAutoMovieResult } from "@automovie/interface";

import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
/**
 * Refuse a prop's read inside its own read at the same film second: a socket
 * chain that returns to the prop.
 */
export function prepareRefuseHumanMountCycle(
  subject: string,
): (
  t: number,
  path: readonly IAutoMovieMotionHumanPerformanceState.IMountVisit[],
) => IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  return (
    t: number,
    path: readonly IAutoMovieMotionHumanPerformanceState.IMountVisit[],
  ): IAutoMovieResult<undefined, IAutoMovieMotionError, null> => {
    if (
      path.some(
        (visit: IAutoMovieMotionHumanPerformanceState.IMountVisit): boolean =>
          visit.subject === subject && visit.time === t,
      )
    )
      return {
        success: false,
        value: null,
        errors: [toHumanMotionError({
          kind: "parameter",
          axis: `props.${subject}.mounted`,
          value: subject,
          reason: `the socket chain returns to ${subject} at ${t} s`,
          fix: "detach one prop from the chain before mounting its carrier",
        }, t)],
      };
    return { success: true, value: undefined };
  };
}
