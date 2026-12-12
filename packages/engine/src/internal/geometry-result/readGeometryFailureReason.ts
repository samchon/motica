import type { IAutoMovieResult } from "@automovie/interface";

/** Format the evidence where an existing exception or domain state needs text. */
export function readGeometryFailureReason(failure: IAutoMovieResult.IFailure<unknown>): string {
  return failure.errors.map(({ reason }) => reason).join("\n");
}
