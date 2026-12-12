import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanSegment,
  IAutoMovieScheduleEntry,
} from "@automovie/interface";

import { cutHolds } from "../../human-contact-windows/human-performance-contacts/cutHolds";
import type { IHumanPerformanceState } from "../../performance-state/IHumanPerformanceState";
import { requireUnclaimed } from "./requireUnclaimed";

/*
 * A planned action placed over its carrier: the channels it claims checked
 * against what the carrier yields and what the other overlays of the same span
 * hold, and the overlay added to its performer. Once the schedule is placed,
 * carriers with instance-specific yields protect their channels for their
 * entire active span.
 */

/**
 * Publish the just-placed overlay's scheduled end and check its claims
 * against earlier placements over the actual shared interval.
 * Parameter person: The performer whose last overlay was just scheduled.
 * Parameter entry: The scheduled overlay, including its resolved end in film
 * seconds.
 * When both overlays use a channel during a shared
 * span.
 */
export function finish(
  state: Pick<IHumanPerformanceState, "clipped">,
  person: IAutoMovieMotionHumanSegment.IPerson,
  entry: IAutoMovieScheduleEntry,
): readonly IAutoMovieMotionError[] {
  const overlay: IAutoMovieMotionHumanSegment.IOverlay =
    person.overlays.at(-1)!;
  overlay.end = entry.end;
  if (entry.intent.until?.type !== "proximity") return [];
  const errors = requireUnclaimed(person, overlay);
  if (errors.length === 0) return errors;
  // A refused overlay's channels, events and holds end at its entry.
  overlay.end = overlay.entryTime;
  state.clipped[overlay.entry] = overlay.entryTime;
  cutHolds(person, overlay.entry, overlay.entryTime).apply();
  return errors;
}
