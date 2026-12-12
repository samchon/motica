import type { IAutoMovieMotionError, IAutoMovieMotionHumanActionContext, IAutoMovieMotionHumanHand, IAutoMovieResult } from "@automovie/interface";

import type { IHumanVoiceStrum } from "./IHumanVoiceStrum";
import type { IVoiceClock } from "./IVoiceClock";
import { badStrum } from "./badStrum";

/** Place optional strum envelopes on the same clock as their chord crossings. */
export function prepare<Instant extends string>(
  props: Pick<IAutoMovieMotionHumanHand.IVoice<Instant>, "notes" | "strums" | "instrument" | "end">,
  clock: IVoiceClock,
  context?: Pick<IAutoMovieMotionHumanActionContext, "subject" | "offset">,
): IAutoMovieResult<ReadonlyMap<number, IHumanVoiceStrum> | undefined, IAutoMovieMotionError, null> {
  const { notes, strums, instrument } = props;
  if (strums === undefined || strums.length === 0) return { success: true, value: undefined };
  if (instrument.type !== "fretted" || instrument.sound !== "strum")
    return badStrum("strums", strums.length, "an authored strum requires a fretted instrument set to strum", context, clock.origin);
  const beats: ReadonlySet<number> = new Set(notes.map(({ time }): number => time));
  const windows: Map<number, IHumanVoiceStrum> = new Map();
  for (const [index, strum] of strums.entries()) {
    const beat: number = clock.origin + strum.time;
    const path: string = `strums[${index}]`;
    if (!beats.has(strum.time) || windows.has(beat))
      return badStrum(`${path}.time`, strum.time, "an envelope must name a chord onset without sharing its beat with another envelope", context, beat);
    const start: number = clock.origin + strum.start;
    const end: number = clock.origin + strum.end;
    if (start <= clock.start || end <= start || clock.end < end || (props.end !== undefined && end === clock.end))
      return badStrum(path, [strum.start, strum.end], "the strum needs an approach and follow-through inside the hands' movement window", context, beat);
    windows.set(beat, { index, start, end });
  }
  return { success: true, value: windows };
}
