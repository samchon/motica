import type { IAutoMovieMotionHumanPhases, IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { prepareScalarProgress } from "./prepareScalarProgress";

/**
 * Progress through a span of a scalar other than time: 0 at `from`, 1 at
 * `to`, held beyond both, and minimum-jerk (Flash and Hogan 1985) or linear
 * between. A shape driven by an angle or a distance reads it as phases read
 * a share of time, and the span may run either way.
 *
 * @returns A clamped reader or a finding on a span with identical ends.
 */
export function prepareHumanPhaseProgress(
  props: Omit<IAutoMovieMotionHumanPhases.IProgress, "value">,
): IAutoMovieResult<(value: number) => number, IAutoMovieMotionError, null> {
  const { from, to }: typeof props = props;
  if (to === from)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "to",
      value: to,
      reason: `the span opens and closes at ${to}`,
      fix: "give the span two different ends",
    });
  return { success: true, value: prepareScalarProgress(props) };
}
