import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanMeeting,
  IAutoMovieMotionHumanPhases,
  IAutoMovieResult,
} from "@automovie/interface";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";


/** Require the local grip key to use the meeting's contact second. */
export function handoverContact<Instant extends string>(
  phases: IAutoMovieMotionHumanPhases<Instant>,
  contact: Instant,
  meeting: IAutoMovieMotionHumanMeeting.IShared,
  offset: number,
): IAutoMovieResult<number, IAutoMovieMotionError, null> {
  const time: number = phases.time(contact);
  if (
    time >= 0 &&
    time < phases.end &&
    Math.abs(time - meeting.time) <= 1e-9
  )
    return { success: true, value: time };
  return refuseHumanMotion({
    kind: "parameter",
    axis: "phases",
    value: time,
    reason: `contact at ${time} s must match the shared meeting at ${meeting.time} s within the action`,
    fix: "place the contact phase at the meeting's second and leave time after it",
  }, offset + time);
}
