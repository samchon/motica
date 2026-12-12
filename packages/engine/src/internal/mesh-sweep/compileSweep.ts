import type { IAutoMovieSweep, IAutoMovieSweepSurface } from "@automovie/interface";

import { readGeometryFailureReason } from "../geometry-result/readGeometryFailureReason";
import { compileSweepResult } from "./compileSweepResult";

/** Compile a spine and section program whose caller requires a surface. */
export function compileSweep(sweep: IAutoMovieSweep): IAutoMovieSweepSurface {
  const result = compileSweepResult(sweep);
  if (!result.success) throw new Error(readGeometryFailureReason(result));
  return result.value;
}
