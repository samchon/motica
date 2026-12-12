import type { IAutoMovieResult } from "@automovie/interface";

import { readGeometryFailureReason } from "../../../geometry-result/readGeometryFailureReason";

/** Read the exact refusal asserted by a geometric fixture. */
export function readGeometryRefusal(result: IAutoMovieResult<unknown>): string {
  if (result.success) throw new Error("Expected the geometric operation to refuse.");
  return readGeometryFailureReason(result);
}
