import { createHumanRangeRefusal } from "./createHumanRangeRefusal";
import { createHumanMotionAbort, type HumanMotionAbort } from "./humanMotionAbort";

/** Describe a rejected count as an integer range with no upper bound. */
export function createHumanCountRefusal(
  axis: string,
  value: number,
  minimum: number,
  Refusal: typeof createHumanMotionAbort,
): HumanMotionAbort {
  return createHumanRangeRefusal(
    axis,
    value,
    {
      kind: "range",
      minimum,
      maximum: null,
      unit: "",
      whole: true,
    },
    Refusal,
  );
}
