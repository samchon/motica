import type { IAutoMovieMotionError, IAutoMovieMotionHumanBreath, IAutoMovieResult } from "@automovie/interface";

import type { IBout } from "./IBout";
import { ONSET } from "./ONSET";
import { RECOVERY } from "./RECOVERY";
import { admitHumanNumericRange } from "../../human-refusal-diagnostics/admitHumanNumericRange";

export function admitExertion(
  exertion: readonly IAutoMovieMotionHumanBreath.IExertion[],
): IAutoMovieResult<IBout[], IAutoMovieMotionError> {
  const errors: IAutoMovieMotionError[] = [];
  const value: IBout[] = [];
  for (const bout of exertion) {
    const recovery: number = bout.recovery ?? RECOVERY;
    const before: number = errors.length;
    for (const check of [
      admitHumanNumericRange("exertion.level", bout.level, {
        kind: "range", minimum: 0, maximum: 1, unit: "",
      }),
      admitHumanNumericRange("exertion.recovery", recovery, {
        kind: "range", minimum: 0, maximum: null, unit: "s", open: "minimum",
      }),
      ...(bout.start === undefined ? [] : [
        admitHumanNumericRange("exertion.end", bout.end, {
          kind: "range", minimum: bout.start, maximum: null, unit: "s",
        }),
      ]),
    ]) if (!check.success) errors.push(...check.errors);
    if (errors.length !== before) continue;
    const weight: number = Math.cbrt(bout.level);
    const start: number = bout.start ?? -Infinity;
    const end: number = bout.end;
    value.push({
      start,
      end,
      recovery,
      drive: (t: number): number =>
        weight *
        Math.max(0, Math.min(1, (t - start) / ONSET, 1 - (t - end) / recovery)),
    });
  }
  return errors.length === 0 ? { success: true, value } : { success: false, value, errors };
}
