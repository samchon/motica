import type {
  AutoMovieMotionHumanActionKey,
  IAutoMovieMotionHumanSegment,
} from "@automovie/interface";
import type { HumanMotionAbort } from "../../human-refusal-diagnostics/humanMotionAbort";


/**
 * Locate a refusal by the overlay's placement order among actions of its id.
 */
export function locate(
  person: IAutoMovieMotionHumanSegment.IPerson,
  overlay: IAutoMovieMotionHumanSegment.IOverlay,
  error: HumanMotionAbort,
  act: AutoMovieMotionHumanActionKey = overlay.name,
): ReturnType<HumanMotionAbort["locate"]> {
  return error.locate({
    performer: person.performer.subject,
    act,
    instance:
      1 +
      [...person.segments, ...person.overlays].filter(
        (entry: IAutoMovieMotionHumanSegment): boolean =>
          entry.id === overlay.id && entry.entry < overlay.entry,
      ).length,
  });
}
