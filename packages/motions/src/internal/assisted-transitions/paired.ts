import type { IAutoMovieMotionError, IAutoMovieMotionHumanCarried, IAutoMovieResult } from "@automovie/interface";

import { HUMAN_CARRIED_COUPLING_OPEN } from "./HUMAN_CARRIED_COUPLING_OPEN";
import { HUMAN_CARRIED_COUPLING_PAIRED } from "./HUMAN_CARRIED_COUPLING_PAIRED";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * The other side's carry for a second helper, refused for a carry with none.
 */
export function paired(
  carry: IAutoMovieMotionHumanCarried.Carry,
  helper: string,
  axis: "with" | "beside",
): IAutoMovieResult<IAutoMovieMotionHumanCarried.Carry, IAutoMovieMotionError, null> {
  const other: IAutoMovieMotionHumanCarried.Carry | undefined =
    HUMAN_CARRIED_COUPLING_PAIRED[carry];
  if (other === undefined)
    return refuseHumanMotion({
      kind: "parameter",
      axis,
      value: helper,
      feasible: {
        kind: "alternatives",
        values: [...HUMAN_CARRIED_COUPLING_OPEN],
      },
      reason: `a second helper takes the other side of a carry that has one, and the ${carry} has none`,
      fix: "choose a carry with another side, or no second helper",
    });
  return { success: true, value: other };
}
