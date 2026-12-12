import type {
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanSegment,
  IAutoMovieScheduleCue,
} from "@automovie/interface";

/** Place the motion's planned events on the segment's film clock. */
export function readPlannedHumanActionEvents(
  segment: IAutoMovieMotionHumanSegment,
): IAutoMovieScheduleCue[] {
  if (segment.attempted === true) return [];
  return segment.motion.events.map(
    (event: IAutoMovieMotionEvent): IAutoMovieScheduleCue => ({
      name: event.name,
      time: segment.offset + event.time,
    }),
  );
}
