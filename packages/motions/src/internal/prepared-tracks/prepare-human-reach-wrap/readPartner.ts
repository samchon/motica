import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPerformerReader,
  IAutoMovieResult,
} from "@automovie/interface";
import { isHumanMissing } from "../../human-performance-reading/refuseHumanMissing";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";


/** Resolve the distinct participant through the occurrence's prepared reader. */
export function readPartner(
  context: IAutoMovieMotionHumanActionContext,
  subject: string,
): IAutoMovieResult<IAutoMovieMotionHumanPerformerReader, IAutoMovieMotionError, null> {
  if (subject !== context.subject)
    try {
      return { success: true, value: context.performer(subject) };
    } catch (error: unknown) {
      if (!isHumanMissing(error, "performer", subject)) throw error;
    }
  return refuseHumanMotion({
    performer: context.subject,
    kind: "participant",
    axis: "partner",
    value: subject,
    reason: "a rear embrace needs a distinct placed partner",
    fix: "name and stage another performer before preparing the wrap",
  }, context.offset);
}
