import { describeHumanRefusalFeasible } from "./describeHumanRefusalFeasible";
import type { IAutoMovieErrorRange } from "@automovie/interface";
import type { IHumanMotionAbortProps } from "./IHumanMotionAbortProps";


/** Give numeric parameter failures one spelling and the exact rejected value. */
export function createHumanRangeRefusal<Finding>(
  axis: string,
  value: number,
  feasible: IAutoMovieErrorRange,
  Refusal: (props: IHumanMotionAbortProps) => Finding,
): Finding {
  const accepted: string = describeHumanRefusalFeasible(feasible);
  return Refusal({
    kind: "parameter",
    axis,
    value,
    feasible,
    reason: `${value}${feasible.unit === "" ? "" : ` ${feasible.unit}`} is outside what ${axis} accepts`,
    fix: `set ${axis} to ${accepted}`,
  });
}
