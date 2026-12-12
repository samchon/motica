import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { toHumanMotionError } from "./toHumanMotionError";
import type { IHumanMotionAbortProps } from "./IHumanMotionAbortProps";

/** Return independently measured findings at a shared film observation. */
export function humanValidationFailure(
  context: Pick<IAutoMovieMotionHumanActionContext, "offset"> &
    Partial<Pick<IAutoMovieMotionHumanActionContext, "subject">>,
  findings: readonly IHumanMotionAbortProps[],
  time: number = 0,
  point?: IAutoMovieVector3,
): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
  return {
    success: false,
    value: null,
    errors: findings.map((finding: IHumanMotionAbortProps): IAutoMovieMotionError =>
      toHumanMotionError(
        {
          ...finding,
          performer: finding.performer || context.subject || "",
        },
        context.offset + time,
        point,
      ),
    ),
  };
}
