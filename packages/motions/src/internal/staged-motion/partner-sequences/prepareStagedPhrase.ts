import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanSword,
  IAutoMovieMotionPhraseDurations,
} from "@automovie/interface";

import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { motionMannerTime } from "../../phase-clock/motionMannerTime";
import { readMotionManner } from "../../phase-clock/readMotionManner";
import { locateHumanFrameFailure } from "../../reference-frames/locateHumanFrameFailure";
import { motionClockPhrase } from "./motionClockPhrase";

/** Apply the performer's timing only to an admitted phrase. */
export function prepareStagedPhrase(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSword.IWield>,
  durations: IAutoMovieMotionPhraseDurations,
): ReturnType<typeof motionClockPhrase> {
  const phrase: ReturnType<typeof motionClockPhrase> =
    motionClockPhrase(durations, context.offset);
  if (!phrase.success) return phrase;
  const manner: ReturnType<typeof readMotionManner> =
    readMotionManner(context, context.params.manner);
  if (!manner.success)
    return withContactWarnings(
      locateHumanFrameFailure(manner, context.subject, context.offset),
      phrase,
    );
  return withContactWarnings({
    ...manner,
    value: motionMannerTime(phrase.value, manner.value),
  }, phrase);
}
