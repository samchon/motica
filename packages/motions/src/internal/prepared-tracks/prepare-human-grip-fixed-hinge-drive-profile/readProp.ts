import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieResult,
} from "@automovie/interface";

import { isHumanMissing } from "../../human-performance-reading/refuseHumanMissing";
import { hingeTarget } from "./hingeTarget";

/** Read only a prop's placed capability. */
export function readProp(context: IAutoMovieMotionHumanActionContext, subject: string, filmTime: number): IAutoMovieResult<IAutoMovieMotionHumanPropReader, IAutoMovieMotionError, null> {
  try {
    return { success: true, value: context.prop(subject) };
  } catch (error: unknown) {
    if (!isHumanMissing(error, "prop", subject)) throw error;
    return hingeTarget(subject, filmTime, error);
  }
}
