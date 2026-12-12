import type { IAutoMovieVector3 } from "@automovie/interface";

import { readGeometryFailureReason } from "../geometry-result/readGeometryFailureReason";
import { measureConvexSeparation } from "./measureConvexSeparation";

/** Bound convex separation without an optional work refusal. */
export function boundConvexSeparation(
  a: readonly IAutoMovieVector3[],
  b: readonly IAutoMovieVector3[],
  sufficient: number = Infinity,
  spend?: () => void,
): number {
  const charge: (() => void) | undefined = spend === undefined
    ? undefined
    : () => {
      spend();
    };
  const measured = measureConvexSeparation(a, b, sufficient, charge)!;
  if (typeof measured !== "number")
    throw new Error(readGeometryFailureReason(measured));
  return measured;
}
