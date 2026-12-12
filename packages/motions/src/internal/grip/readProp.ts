import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPropReader,
} from "@automovie/interface";

import { isHumanMissing } from "../human-performance-reading/refuseHumanMissing";

/** A prop of the performance, or none where the subject names no prop. */
export function readProp(
  context: IAutoMovieMotionHumanActionContext,
  subject: string,
): IAutoMovieMotionHumanPropReader | undefined {
  try {
    return context.prop(subject);
  } catch (error: unknown) {
    if (!isHumanMissing(error, "prop", subject)) throw error;
    return undefined;
  }
}
