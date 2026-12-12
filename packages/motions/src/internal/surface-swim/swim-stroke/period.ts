import type { IAutoMovieMotionError, IAutoMovieMotionHumanSwimStroke, IAutoMovieResult } from "@automovie/interface";

import { admitHumanNumericRange } from "../../human-refusal-diagnostics/admitHumanNumericRange";
import { butterflyPeriod } from "../butterfly/butterflyPeriod";
import { KEY_SECONDS as SWIM_STROKE_KEY_SECONDS } from "./KEY_SECONDS";

/** The seconds of a cycle at the supplied tempo, independent of the body. */
export function period(
  stroke: IAutoMovieMotionHumanSwimStroke.Name,
  tempo: number,
): IAutoMovieResult<number, IAutoMovieMotionError, null> {
  if (stroke === "butterfly") return butterflyPeriod(tempo);
  const rate: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("tempo", tempo, {
    kind: "range", minimum: 0, maximum: Number.MAX_VALUE, open: "minimum", unit: "",
  });
  if (!rate.success) return rate;
  const value: number = SWIM_STROKE_KEY_SECONDS[stroke].reduce(
    (sum: number, seconds: number): number => sum + seconds * rate.value,
    0,
  );
  return { success: true, value };
}
