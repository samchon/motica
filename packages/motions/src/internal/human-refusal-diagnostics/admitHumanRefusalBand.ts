import type { IAutoMovieErrorRange } from "@automovie/interface";

import { createHumanRangeRefusal } from "./createHumanRangeRefusal";
import { createHumanMotionAbort } from "./humanMotionAbort";

/** Apply each endpoint's inclusion and report unbounded ends as null. */
export function admitHumanRefusalBand(
  axis: string,
  value: number,
  minimum: number,
  maximum: number,
  unit: string,
  open: IAutoMovieErrorRange["open"],
  Refusal: typeof createHumanMotionAbort,
): number {
  const low: boolean =
    open === "minimum" || open === "both" ? value > minimum : value >= minimum;
  const high: boolean =
    open === "maximum" || open === "both" ? value < maximum : value <= maximum;
  if (low && high) return value;
  throw createHumanRangeRefusal(
    axis,
    value,
    {
      kind: "range",
      minimum: minimum === -Infinity ? null : minimum,
      maximum: maximum === Infinity ? null : maximum,
      unit,
      ...(open === undefined ? {} : { open }),
    },
    Refusal,
  );
}
