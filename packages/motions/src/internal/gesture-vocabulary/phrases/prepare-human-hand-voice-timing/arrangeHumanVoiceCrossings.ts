import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import type { ICrossing as IPrepareHumanHandVoiceTimingCrossing } from "./ICrossing";
import { badTiming as prepareHumanHandVoiceTimingBadTiming } from "./badTiming";

/** Admit and order exact crossings for a stroke already ordered by string. */
export function arrangeHumanVoiceCrossings<Stroke extends IPrepareHumanHandVoiceTimingCrossing>(
  chord: Stroke[],
  strum: boolean,
  nextBeat: number,
): IAutoMovieResult<Stroke[], IAutoMovieMotionError, null> {
  const authored: Stroke | undefined = chord.find(
    (item: Stroke): boolean => item.sound !== undefined,
  );
  if (authored === undefined) return { success: true, value: chord };
  const missing: Stroke | undefined = chord.find(
    (item: Stroke): boolean => item.sound === undefined,
  );
  if (strum && missing !== undefined)
    return prepareHumanHandVoiceTimingBadTiming(`notes[${missing.index}].fretTiming`, [authored.sound!],
      "a strum with authored crossings needs a crossing time for every string");
  if (strum && chord.length > 1) {
    const direction: number = Math.sign(
      chord.at(-1)!.sound! - chord[0]!.sound!,
    );
    for (let i: number = 1; i < chord.length; ++i) {
      const previous: number = chord[i - 1]!.sound!;
      const crossing: Stroke = chord[i]!;
      if (direction === 0 || Math.sign(crossing.sound! - previous) !== direction)
        return prepareHumanHandVoiceTimingBadTiming(`notes[${crossing.index}].fretTiming.sound`, [previous, crossing.sound!],
          "a single strum crosses the strings in one direction at distinct seconds");
    }
  }
  for (const item of chord)
    if (item.sound !== undefined && item.sound >= nextBeat)
      return prepareHumanHandVoiceTimingBadTiming(`notes[${item.index}].fretTiming.sound`, [item.sound, nextBeat],
        "a sounding stroke needs to cross the strings before the next beat");
  if (strum) chord.sort((a: Stroke, b: Stroke): number => a.sound! - b.sound!);
  return { success: true, value: chord };
}
