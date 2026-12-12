import type { IAutoMovieMotionError, IAutoMovieMotionHumanBearing, IAutoMovieResult } from "@automovie/interface";

import { seated } from "./seated";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Refuse a key that rests the body on no bearer region and on no locked hand.
 */
export function rested(
  key: IAutoMovieMotionHumanBearing.ICoupleKey,
  axis: string,
  filmTime?: number,
): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  if (
    (key.rests === undefined || key.on === undefined) &&
    seated(key).length === 0
  )
    return refuseHumanMotion({
      kind: "parameter",
      axis: `${axis}.rests`,
      value: key.rests ?? null,
      reason:
        "the key names no region the body rests on and no hand locked under it",
      fix: "name the resting regions, or lock a hand under a borne region with `at`",
    }, filmTime);
  return { success: true, value: undefined };
}
