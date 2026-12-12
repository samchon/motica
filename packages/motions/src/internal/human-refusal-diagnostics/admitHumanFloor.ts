import { createHumanRangeRefusal } from "./createHumanRangeRefusal";
import { createHumanMotionAbort } from "./humanMotionAbort";

/** Distinguish an inclusive floor from a floor outside the admitted range. */
export function admitHumanFloor(
  axis: string,
  value: number,
  minimum: number,
  unit: string,
  open: boolean,
  Refusal: typeof createHumanMotionAbort,
): number {
  if (open ? value > minimum : value >= minimum) return value;
  throw createHumanRangeRefusal(
    axis,
    value,
    {
      kind: "range",
      minimum,
      maximum: null,
      unit,
      ...(open ? { open: "minimum" } : {}),
    },
    Refusal,
  );
}
