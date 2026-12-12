import type {
  IAutoMovieMotionHumanSegment,
  IAutoMovieScheduleCue,
} from "@automovie/interface";

import { readPlannedHumanActionEvents } from "./readPlannedHumanActionEvents";

/**
 * The planned events within the segment's entry and `end`, in plan order.
 * Parameter recorded: The schedule entry's events, when known; otherwise
 * the motion's events on the segment's clock.
 */
export function readPlayedHumanActionEvents(
  segment: IAutoMovieMotionHumanSegment,
  end: number,
  recorded?: readonly IAutoMovieScheduleCue[],
): IAutoMovieScheduleCue[] {
  if (segment.attempted === true) return [];
  // The event defining a cut plays at the exact boundary.
  const events: IAutoMovieScheduleCue[] = [];
  for (const event of recorded ?? readPlannedHumanActionEvents(segment)) {
    if (event.time >= segment.entryTime && event.time <= end)
      events.push({ name: event.name, time: event.time });
  }
  return events;
}
