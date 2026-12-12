import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanSurface,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { SIDES } from "../reference-frames/SIDES";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Admit the selected alpine edge transfer before planning the
 * glide. An edge transfer occurs strictly inside the glide, counters by at most
 * 35 degrees, and switches to the opposite cant. Each edge stays within 45
 * degrees, and each pivot coordinate stays within one metre of the foot
 * origin.
 * Parameter duration: The authored glide duration in seconds.
 * Parameter transfer: The requested edge transfer, if present.
 * Returns the admitted edge transfer or the field that exceeds its bound.
 */
export function admitSnowGlide(
  duration: number,
  transfer: IAutoMovieMotionHumanSurface.ISkiEdgeTransfer,
): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  const time: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(
    "edgeTransfer.at",
    transfer.time,
    { kind: "range", minimum: 0, maximum: duration, unit: "s", open: "both" },
  );
  if (!time.success) return time;
  const counter: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(
    "edgeTransfer.counter",
    transfer.counter,
    { kind: "range", minimum: 0, maximum: 35, unit: "deg" },
  );
  if (!counter.success) return counter;
  for (const [name, edge] of [
    ["first", transfer.first],
    ["next", transfer.next],
  ] as const) {
    const cant: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(
      `edgeTransfer.${name}.degrees`,
      edge.degrees,
      { kind: "range", minimum: -45, maximum: 45, unit: "deg" },
    );
    if (!cant.success) return cant;
    for (const side of SIDES) {
      const pivot: IAutoMovieVector3 = edge.pivots[side];
      for (const axis of ["x", "y", "z"] as const) {
        const offset: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(
          `edgeTransfer.${name}.pivots.${side}.${axis}`,
          pivot[axis],
          { kind: "range", minimum: -1, maximum: 1, unit: "m" },
        );
        if (!offset.success) return offset;
      }
    }
  }
  if (transfer.first.degrees * transfer.next.degrees >= 0)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "edgeTransfer.next.degrees",
      value: transfer.next.degrees,
      feasible: null,
      reason: "the new ski edges must have the opposite sign",
      fix: "select the other pair of ski edges with the opposite cant",
    });
  return { success: true, value: undefined };
}
