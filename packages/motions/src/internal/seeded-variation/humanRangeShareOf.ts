import type {
  AutoMovieMotionHumanRangeLevel,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanRangeLevelSource,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { HUMAN_RANGE_LEVELS } from "./HUMAN_RANGE_LEVELS";
import { HUMAN_RANGE_LEVEL_NAMES } from "./HUMAN_RANGE_LEVEL_NAMES";

/** The share of its range a level or scale names. */
export function humanRangeShareOf(
  amount: IAutoMovieMotionHumanRangeLevelSource,
): IAutoMovieResult<number, IAutoMovieMotionError, null> {
  if (amount.type === "level") return { success: true, value: HUMAN_RANGE_LEVELS[amount.level] };
  if (amount.scale < 0.5 || amount.scale > 1.5) {
    const next: AutoMovieMotionHumanRangeLevel | undefined =
      HUMAN_RANGE_LEVEL_NAMES[
        HUMAN_RANGE_LEVEL_NAMES.indexOf(amount.level) + (amount.scale > 1 ? 1 : -1)
      ];
    return refuseHumanMotion({
      kind: "parameter", axis: "scale", value: amount.scale,
      feasible: { kind: "range", minimum: 0.5, maximum: 1.5, unit: "" },
      reason: `A scale of ${amount.scale} on ${amount.level} lies outside [0.5, 1.5]`,
      fix: next === undefined ? "state explicit degrees" : `use the level ${next}`,
    });
  }
  const scaled: number = HUMAN_RANGE_LEVELS[amount.level] * amount.scale;
  if (scaled > 1)
    return refuseHumanMotion({
      kind: "parameter", axis: "scale", value: amount.scale,
      feasible: { kind: "range", minimum: 0.5, maximum: 1 / HUMAN_RANGE_LEVELS[amount.level], unit: "" },
      reason: `${amount.level} scaled by ${amount.scale} exceeds the whole range`,
      fix: "scale the level within the whole range",
    });
  return { success: true, value: scaled };
}
