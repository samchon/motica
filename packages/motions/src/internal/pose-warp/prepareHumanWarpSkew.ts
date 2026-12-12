import { AutoMovieEngineMotionWarp } from "@automovie/engine";
import type { IAutoMovieMotionError, IAutoMovieResult, IAutoMovieVector3 } from "@automovie/interface";

import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import { HUMAN_WARP_STEP } from "./HUMAN_WARP_STEP";

/** Measure path length only on accepted lower-track samples. */
export function prepareHumanWarpSkew(
  path: (t: number) => IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null>,
  start: number,
  end: number,
  offset: number,
): IAutoMovieResult<(t: number) => number, IAutoMovieMotionError, null> {
  const prepared: ReturnType<typeof AutoMovieEngineMotionWarp.prepareSkew<IAutoMovieMotionError>> =
    AutoMovieEngineMotionWarp.prepareSkew(path, start, end, HUMAN_WARP_STEP);
  function finding(error: IAutoMovieMotionError | AutoMovieEngineMotionWarp.ISkewError): IAutoMovieMotionError {
    return error.domain === "motion" ? error : toHumanMotionError({
      kind: "parameter", axis: error.axis, value: error.value, feasible: error.feasible,
      reason: error.reason, fix: error.fix, source: error,
    }, offset + start);
  }
  const notes: Pick<ReturnType<typeof prepareHumanWarpSkew>, "warnings"> =
    prepared.warnings === undefined ? {} : { warnings: prepared.warnings.map(finding) };
  return prepared.success
    ? { success: true, value: prepared.value, ...notes }
    : { success: false, value: null, errors: prepared.errors.map(finding), ...notes };
}
