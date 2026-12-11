import type { IAutoMovieMotionError, IAutoMovieMotionHumanBalance, IAutoMovieResult } from "@automovie/interface";

import { INSTANTS } from "./INSTANTS";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * A balance bound as one of the wipe's instants: its own event, or the law's
 * default when absent.
 */
export function bound(
  value: IAutoMovieMotionHumanBalance.IBound | undefined,
  fallback: string,
  axis: string,
): IAutoMovieResult<string, IAutoMovieMotionError, null> {
  if (value === undefined) return { success: true, value: fallback };
  if (
    value.of === undefined &&
    (value.index ?? 0) === 0 &&
    (INSTANTS as readonly string[]).includes(value.event)
  )
    return { success: true, value: value.event };
  return refuseHumanMotion({
    kind: "parameter",
    axis,
    value: value.event,
    feasible: { kind: "alternatives", values: [...INSTANTS] },
    reason: `a wipe's balance is bounded by its own events, and ${value.of === undefined ? "" : `${value.of}'s `}${value.event} is not one`,
    fix: "bound the balance by one of the wipe's own events",
  });
}
