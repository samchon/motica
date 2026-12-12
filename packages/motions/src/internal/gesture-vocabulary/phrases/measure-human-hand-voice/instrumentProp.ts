import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPropReader,
} from "@automovie/interface";

import { isHumanMissing } from "../../../human-performance-reading/refuseHumanMissing";
import { refuseHumanMotion } from "../../../human-refusal-diagnostics/refuseHumanMotion";
import { toHumanMotionError } from "../../../human-refusal-diagnostics/toHumanMotionError";

/** Read the instrument prop, or refuse a missing one. */
export function instrumentProp(context: IAutoMovieMotionHumanActionContext, subject: string): IAutoMovieResult<IAutoMovieMotionHumanPropReader, IAutoMovieMotionError, null> {
  try {
    return { success: true, value: context.prop(subject) };
  } catch (error: unknown) {
    if (!isHumanMissing(error, "prop", subject)) throw error;
    return refuseHumanMotion({
      ...error,
      axis: "instrument.prop",
      source: toHumanMotionError(error),
      reason: subject + ": the score cannot find its instrument prop",
    });
  }
}
