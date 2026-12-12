import { isHumanMissing } from "../human-performance-reading/refuseHumanMissing";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPerformerReader,
} from "@automovie/interface";

/**
 * The context's reader of a performer, or none when the subject is not one.
 *
 *   A context refuses a subject it does not place as a performer, and that
 *   subject is then read as a prop.
 *
 * @param context The action's context.
 * @param subject The subject's id.
 */
function performerOf(
  context: IAutoMovieMotionHumanActionContext,
  subject: string,
): IAutoMovieMotionHumanPerformerReader | undefined {
  try {
    return context.performer(subject);
  } catch (error: unknown) {
    if (!isHumanMissing(error, "performer", subject)) throw error;
    return undefined;
  }
}

export { performerOf as readHumanFramePerformer };
