import type {
  IAutoMovieConstraintError,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { slipConstraint } from "./slipConstraint";

/** Locate all findings from one foothold or slide calculation. */
export function readSlipKernel<T>(
  result: IAutoMovieResult<T, IAutoMovieConstraintError, null>,
  offset: number,
  point: IAutoMovieVector3,
): IAutoMovieResult<T, IAutoMovieMotionError, null> {
  function locate(finding: IAutoMovieConstraintError): IAutoMovieMotionError {
    return slipConstraint(finding, offset, point);
  }
  const warnings: readonly IAutoMovieMotionError[] | undefined = result.warnings?.map(locate);
  const notices: Pick<IAutoMovieResult<T, IAutoMovieMotionError>, "warnings"> =
    warnings === undefined ? {} : { warnings };
  return result.success
    ? { success: true, value: result.value, ...notices }
    : { success: false, value: null, errors: result.errors.map(locate), ...notices };
}
