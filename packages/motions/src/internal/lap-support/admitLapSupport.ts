import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import type { ILap } from "./ILap";

/**
 * Admit a partner's thighs as a lap at no more than 30 degrees from level.
 */
export function admitLapSupport(
  partner: string,
  lap: ILap,
  thigh: number,
  filmTime: number,
): IAutoMovieResult<ILap, IAutoMovieMotionError, null> {
  if (lap.drop > 0.5 * thigh)
    return refuseHumanMotion({
      kind: "base",
      axis: "partner",
      value: partner,
      reason: `the partner's knees lie ${(lap.drop * 1000).toFixed(0)} mm below the hips, so there is no lap`,
      fix: "seat the partner first",
    }, filmTime, lap.frame.position);
  return { success: true, value: lap };
}
