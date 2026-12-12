import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/** Locate a failed flank or palm fit at the partner the caller can move. */
export function unreachable(partner: string, value: unknown, reason: string, maximum?: number, source?: IAutoMovieMotionError): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
  return refuseHumanMotion({
    kind: "reach",
    axis: "partner",
    value,
    ...(maximum === undefined ? {} : { feasible: { kind: "range", minimum: 0, maximum, unit: "m" } }),
    ...(source === undefined ? {} : { source }),
    reason: `${partner}: ${reason}`,
    fix: "stage the partner nearer with enough room round their flank",
  });
}
