import type { IAutoMovieMotionError, IAutoMovieMotionHumanLogRoll, IAutoMovieResult } from "@automovie/interface";

import type { IRawInput } from "./IRawInput";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * The authored destination as one tagged variant: saved vocabulary
 * parameters carry the count or the place without the tag.
 */
export function admit(input: IRawInput): IAutoMovieResult<IAutoMovieMotionHumanLogRoll, IAutoMovieMotionError, null> {
  const { type, halfTurns, to, ...base }: IRawInput = input;
  if (
    halfTurns !== undefined &&
    to === undefined &&
    (type === undefined || type === "halfTurns")
  )
    return { success: true, value: { ...base, type: "halfTurns", halfTurns } };
  if (
    to !== undefined &&
    halfTurns === undefined &&
    (type === undefined || type === "to")
  )
    return { success: true, value: { ...base, type: "to", to } };
  return refuseHumanMotion({
    kind: "parameter",
    axis: "halfTurns",
    value: halfTurns ?? "none",
    reason:
      halfTurns !== undefined && to !== undefined
        ? "a log roll names both a count of half turns and a place"
        : halfTurns === undefined && to === undefined
          ? "a log roll names neither a count of half turns and a place"
          : "the log roll's type disagrees with its destination",
    fix: "give either the half turns or the place and use its matching type",
  });
}
