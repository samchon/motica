import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Return when the throw closes the distance to the edge of reach.
 *
 * The throw must approach from outside the reach.
 */
export function meetFlight(
  partner: string,
  ahead: number,
  closing: number,
): IAutoMovieResult<number, IAutoMovieMotionError, null> {
  if (ahead <= 0 || closing <= 0)
    return refuseHumanMotion({
      kind: "reach",
      axis: "partner",
      value: partner,
      reason:
        ahead <= 0
          ? "the throw starts within the reach"
          : "the throw never comes within reach",
      fix:
        ahead <= 0
          ? "stand farther from the thrower, beyond the arms' reach of the release"
          : "stand on the throw's path, or aim the throw at the catcher",
    });
  return { success: true, value: ahead / closing };
}
