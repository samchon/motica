import type { IAutoMovieMotionError } from "@automovie/interface";

import type { ISpan } from "./ISpan";

/**
 * The span a speed refusal had and the span it needs, seconds; none for any
 * other refusal.
 */
export function span(error: IAutoMovieMotionError | undefined): ISpan | undefined {
  if (
    error === undefined ||
    error.kind !== "reach" ||
    error.axis !== "duration" ||
    error.feasible === null ||
    error.feasible === undefined ||
    error.feasible.kind !== "range" ||
    error.feasible.unit !== "s" ||
    error.feasible.minimum === null ||
    !Number.isFinite(error.feasible.minimum) ||
    typeof error.value !== "number" ||
    !Number.isFinite(error.value) ||
    error.value <= 0
  )
    return undefined;
  return {
    group: error.group,
    had: error.value,
    needs: error.feasible.minimum,
  };
}
