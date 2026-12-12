import type { IAutoMovieMotionError } from "@automovie/interface";

import type { AutoMovieMotionHumanPerformance } from "../../../perform/AutoMovieMotionHumanPerformance";

/**
 * Check the located refusal retained during synchronous performance construction.
 *
 * @param task Performance construction to call.
 * @param expected Kind, axis and action required of the refusal.
 * @returns Whether subject a received the expected refusal with a positive
 * action instance and nonblank reason and repair text.
 */
export function motionHumanRefusal(
  task: () => AutoMovieMotionHumanPerformance,
  expected: {
    kind: IAutoMovieMotionError.Kind;
    axis: string;
    act: string;
  },
): boolean {
  return task().errors.some((error): boolean =>
    error.domain === "motion" &&
    error.severity === "error" &&
    error.kind === expected.kind &&
    error.axis === expected.axis &&
    error.act === expected.act &&
    error.performer === "a" &&
    error.instance > 0 &&
    error.reason.trim().length > 0 &&
    error.fix.trim().length > 0 &&
    !/\bundefined\b/.test(`${error.reason} ${error.fix}`)
  );
}
