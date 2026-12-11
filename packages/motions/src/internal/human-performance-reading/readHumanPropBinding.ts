import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { isHumanMissing } from "./refuseHumanMissing";

/** Bind an authored prop at its first use, preserving structural errors in its reader. */
export function readHumanPropBinding(
  context: Pick<IAutoMovieMotionHumanActionContext, "prop" | "offset">,
  subject: string,
  time: number = 0,
): IAutoMovieResult<IAutoMovieMotionHumanPropReader, IAutoMovieMotionError, null> {
  try {
    return { success: true, value: context.prop(subject) };
  } catch (error: unknown) {
    if (!isHumanMissing(error, "prop", subject)) throw error;
    return refuseHumanMotion(error, context.offset + time);
  }
}
