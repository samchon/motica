import { AutoMovieEngineGravity } from "@automovie/engine";
import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Return the later root of the toss's height at the catching plane.
 *
 * The toss must rise and reach that height before descending.
 */
export function tossFlight(
  partner: string,
  vy: number,
  fall: number,
): IAutoMovieResult<number, IAutoMovieMotionError, null> {
  const g: number = AutoMovieEngineGravity.STANDARD;
  if (vy * vy + 2 * g * fall < 0 || vy <= 0)
    return refuseHumanMotion({
      kind: "reach",
      axis: "partner",
      value: partner,
      reason: "the toss never rises to the chest to be caught",
      fix: "toss the object up, above the chest",
    });
  return { success: true, value: (vy + Math.sqrt(vy * vy + 2 * g * fall)) / g };
}
