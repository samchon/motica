import type { IAutoMovieMotionHumanRangeExplicit } from "@automovie/interface";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";


/**
 * Refuses explicit degrees that are unsourced, negative or past a limit.
 */
export function prepareHumanRangeChecked(
  most: number,
  what: string,
): (amount: IAutoMovieMotionHumanRangeExplicit) => ReturnType<typeof admitHumanNumericRange> {
  return (amount: IAutoMovieMotionHumanRangeExplicit): ReturnType<typeof admitHumanNumericRange> => {
    if (amount.source.trim() === "")
      return refuseHumanMotion({
        kind: "parameter", axis: "source", value: amount.source,
        reason: "Explicit degrees state their source",
        fix: "give the source of the authored angle",
      });
    return admitHumanNumericRange(what, amount.degrees, {
      kind: "range", minimum: 0, maximum: most === Infinity ? null : most, unit: "degrees",
    });
  };
}
