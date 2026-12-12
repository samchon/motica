import type { IAutoMovieMotionHumanActionContext } from "@automovie/interface";

import { isHumanMissing } from "../human-performance-reading/refuseHumanMissing";

/**
 * Whether the context knows an id as a performer.
 */
export function humanReachPerforms(
  context: IAutoMovieMotionHumanActionContext,
  id: string,
): boolean {
  try {
    context.performer(id);
    return true;
  } catch (error: unknown) {
    if (isHumanMissing(error, "performer", id)) return false;
    throw error;
  }
}
