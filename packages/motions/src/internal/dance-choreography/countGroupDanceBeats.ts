import type { IAutoMovieMotionError, IAutoMovieMotionHumanGroupDance, IAutoMovieResult } from "@automovie/interface";

import type { IGroupDanceCount } from "./IGroupDanceCount";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { createHumanRangeRefusal } from "../human-refusal-diagnostics/createHumanRangeRefusal";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/**
 * Count a group dance.
 *
 * @param p The kind, the repeats and the variation.
 * @returns The count, or findings for repeats rounding below one or negative variation.
 */
export function countGroupDanceBeats(
  p: Pick<
    IAutoMovieMotionHumanGroupDance.IParams,
    "kind" | "repeats" | "vary"
  >,
): IAutoMovieResult<IGroupDanceCount, IAutoMovieMotionError, null> {
  const repeats: number = Math.round(p.repeats ?? 1);
  const vary: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(
    "vary", p.vary ?? 0.02, { kind: "range", minimum: 0, maximum: null, unit: "s" },
  );
  if (repeats < 1 || !vary.success)
    return {
      success: false, value: null,
      errors: [
        ...(repeats < 1 ? [createHumanRangeRefusal("repeats", p.repeats ?? 1, {
          kind: "range", minimum: 1, maximum: null, whole: true, unit: "",
        }, toHumanMotionError)] : []),
        ...(vary.success ? [] : vary.errors),
      ],
    };
  return { success: true, value: { repeats, vary: vary.value, counts: (p.kind === "conga" ? 4 : 8) * repeats } };
}
