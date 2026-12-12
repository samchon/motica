import type { IAutoMovieMotionHumanActionContext } from "@automovie/interface";

import { isHumanMissing } from "../human-performance-reading/refuseHumanMissing";

/**
 * Whether the performance places a performer of that subject.
 */
export function isPerformer(
  context: IAutoMovieMotionHumanActionContext,
  subject: string,
): boolean {
  try {
    context.performer(subject);
    return true;
  } catch (error: unknown) {
    if (!isHumanMissing(error, "performer", subject)) throw error;
    return false;
  }
}
