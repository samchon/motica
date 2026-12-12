import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/** Return a keyed support's authored parameter finding at its local time. */
export function prepareHumanKeyedSupportContactParameter(
  context: IAutoMovieMotionHumanActionContext,
  axis: string,
  value: unknown,
  reason: string,
  fix: string,
  time?: number,
): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
  return humanValidationFailure(context, [{
    kind: "parameter",
    axis,
    value,
    reason,
    fix,
  }], time);
}
