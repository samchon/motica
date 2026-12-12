import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import { admitHumanNumericRange } from "../../human-refusal-diagnostics/admitHumanNumericRange";
import { PERIOD } from "./PERIOD";

/** Admit the measured cadence before preparing a body. */
export function butterflyPeriod(tempo: number): IAutoMovieResult<number, IAutoMovieMotionError, null> {
  const cadence: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("tempo", tempo, {
    kind: "range", minimum: 1, maximum: 1, unit: "",
  });
  return cadence.success ? { ...cadence, value: PERIOD } : cadence;
}
