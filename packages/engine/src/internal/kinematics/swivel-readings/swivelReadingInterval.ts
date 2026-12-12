import type {
  IAutoMovieAngleRange,
  IAutoMovieJointConstraint,
} from "@automovie/interface";

import { prepareFlexedRange } from "../../joint-rom/prepareFlexedRange";
import type { SwivelReadingAxis } from "./SwivelReadingAxis";

export function swivelReadingInterval(
  constraint: IAutoMovieJointConstraint,
  axis: SwivelReadingAxis,
): IAutoMovieAngleRange | null {
  if (axis === "flexion") return constraint.flexion;
  return prepareFlexedRange(constraint, axis)(
    (axis === "abduction"
      ? constraint.abductionFlexed
      : constraint.twistFlexed
    )?.flexion ?? null,
  );
}
