import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPropReader,
} from "@automovie/interface";
import { isHumanMissing } from "../human-performance-reading/refuseHumanMissing";

/** Bind a prop for a Frame measure that reports absence as data. */
export function readHumanFrameProp(
  context: Pick<IAutoMovieMotionHumanActionContext, "prop">,
  subject: string,
): IAutoMovieMotionHumanPropReader | undefined {
  try {
    return context.prop(subject);
  } catch (error: unknown) {
    if (isHumanMissing(error, "prop", subject))
      return undefined;
    throw error;
  }
}
