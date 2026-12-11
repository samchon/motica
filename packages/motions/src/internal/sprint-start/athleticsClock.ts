import type {
  IAutoMovieMotionClock,
  IAutoMovieMotionClockInstant,
  IAutoMovieMotionManner,
} from "@automovie/interface";

import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { motionClockResult } from "../phase-clock/motionClockResult";
import { motionMannerTime } from "../phase-clock/motionMannerTime";
import { motionClockPhrase } from "../staged-motion/partner-sequences/motionClockPhrase";

/**
 * Prepare the sprint start clock from the crouch, the held set and the
 * release phases.
 *
 * With a drive, the runner answers the gun after its `reaction` seconds: the
 * hands leave the track at `release`, the rear foot at `rearBlockOff` halfway
 * through the drive, and the front foot at `blockExit`. The tempo and hold
 * modifiers time the crouch, the set and the drive; the reaction is the
 * runner's own and keeps its seconds. Without a drive the set is held to the
 * gun and no reaction follows.
 */
export function athleticsClock(
  crouch: number,
  hold: number,
  drive: number | undefined,
  reaction: number,
  modifiers: IAutoMovieMotionManner.IModifiers,
  filmTime?: number,
): ReturnType<typeof motionClockPhrase> {
  const phrase: ReturnType<typeof motionClockPhrase> = motionClockPhrase({
    prepare: crouch,
    attack: 0,
    hold,
    retract: drive ?? 0.001,
  }, filmTime);
  if (!phrase.success) return phrase;
  const timed: IAutoMovieMotionClock = motionMannerTime(phrase.value, modifiers);
  const gun: number = timed.time("relax");
  const lag: number = drive === undefined ? 0 : reaction;
  const release: number = gun + lag;
  const end: number = timed.end + lag;
  return withContactWarnings(motionClockResult(end, [
    ...timed.instants.map((instant: IAutoMovieMotionClockInstant): IAutoMovieMotionClockInstant =>
      instant.time > gun ? { ...instant, time: instant.time + lag } : instant,
    ),
    { name: "onYourMarks", time: 0 },
    { name: "set", time: timed.time("ready") },
    { name: "gun", time: gun },
    ...(drive === undefined
      ? []
      : [
          { name: "release", time: release },
          { name: "rearBlockOff", time: release + (end - release) / 2 },
          { name: "blockExit", time: end },
        ]),
  ], filmTime), phrase);
}
