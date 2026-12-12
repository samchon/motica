import type {
  IAutoMovieMotionHumanTrunk,
  IAutoMovieMotionInfluence,
} from "@automovie/interface";

import { prepareInfluenceKeyWeight } from "../trunk-authoring/prepareInfluenceKeyWeight";

/**
 * A goal's held weight at a second: 0 at its `start`, minimum-jerk to 1 at
 * `time`, 1 until `holdEnd` and back to 0 through any authored release.
 * A hold through the cut keeps its full weight on the last key.
 */
export function prepareHumanTrunkHeldLeanAmount(
  lean: IAutoMovieMotionHumanTrunk.IWithinLean,
): (t: number) => number {
  const influence: IAutoMovieMotionInfluence = {
    start: lean.start,
    end: lean.end,
    rise: lean.time - lean.start,
    fall: lean.end - (lean.holdEnd ?? lean.end),
    peak: 1,
  };
  return prepareInfluenceKeyWeight(influence);
}
