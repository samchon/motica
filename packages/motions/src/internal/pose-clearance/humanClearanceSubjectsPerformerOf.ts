import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPerformerReader,
} from "@automovie/interface";

import { isHumanMissing } from "../human-performance-reading/refuseHumanMissing";

/**
 * A performer the context reads, or none for an id it does not know as one.
 */
export function humanClearanceSubjectsPerformerOf(
  context: IAutoMovieMotionHumanActionContext,
  id: string,
): IAutoMovieMotionHumanPerformerReader | undefined {
  try {
    return context.performer(id);
  } catch (error: unknown) {
    if (isHumanMissing(error, "performer", id)) return undefined;
    throw error;
  }
}
