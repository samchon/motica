import type {
  IAutoMovieAngleRange,
  IAutoMovieJointConstraint,
} from "@automovie/interface";

import { prepareFlexedCeiling } from "./prepareFlexedCeiling";

/**
 * Prepare a joint's admitted interval on an axis whose ceiling rises with
 * flexion (`prepareFlexedCeiling`): the axis's interval with that ceiling.
 */
export function prepareFlexedRange(
  constraint: IAutoMovieJointConstraint,
  axis: "abduction" | "twist",
): (flexion: number | null) => IAutoMovieAngleRange | null {
  const allowed: IAutoMovieAngleRange | null = constraint[axis];
  const ceiling: ((flexion: number | null) => number) | null =
    prepareFlexedCeiling(constraint, axis);
  if (allowed === null || ceiling === null)
    return (): IAutoMovieAngleRange | null => allowed;
  return (flexion: number | null): IAutoMovieAngleRange | null => {
    const max: number = ceiling(flexion);
    return max === allowed.max ? allowed : { min: allowed.min, max };
  };
}
