import type { IAutoMovieMotionHumanHand, IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import type { IHumanVoiceTiming } from "./IHumanVoiceTiming";
import type { Note as PrepareHumanHandVoiceTimingNote } from "./Note";
import { badTiming as prepareHumanHandVoiceTimingBadTiming } from "./badTiming";
import { admitHumanNumericRange } from "../../../human-refusal-diagnostics/admitHumanNumericRange";
import { refuseHumanMotion } from "../../../human-refusal-diagnostics/refuseHumanMotion";
import { locateHumanFrameFailure } from "../../../reference-frames/locateHumanFrameFailure";

/** Admit explicit physical boundaries and keep the inferred timing for ordinary notes. */
export function prepare(
  instrument: IAutoMovieMotionHumanHand.IVoiceInstrument,
  notes: readonly PrepareHumanHandVoiceTimingNote[],
  offset: number,
): IAutoMovieResult<IHumanVoiceTiming[], IAutoMovieMotionError, null> {
  const timings: IHumanVoiceTiming[] = [];
  const errors: IAutoMovieMotionError[] = [];
  for (const [index, note] of notes.entries()) {
    const result: ReturnType<typeof prepareNote> = prepareNote(note, index);
    if (result.success) timings.push(result.value);
    else errors.push(...locateHumanFrameFailure(result, "", offset + Math.max(0, note.time)).errors);
  }
  return errors.length === 0
    ? { success: true, value: timings }
    : { success: false, value: null, errors };

  function prepareNote(
    note: PrepareHumanHandVoiceTimingNote,
    index: number,
  ): IAutoMovieResult<IHumanVoiceTiming, IAutoMovieMotionError, null> {
    const path: string = `notes[${index}]`;
    const beat: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(`${path}.time`, note.time, {
      kind: "range", minimum: notes[index - 1]?.time ?? 0, maximum: null, unit: "s",
    });
    if (!beat.success) return beat;
    const at: number = beat.value;
    const { duration, keyTiming, fretTiming } = note;
    const release: number = at + duration;
    if (keyTiming !== undefined && (instrument.type !== "keys" || fretTiming !== undefined))
      return prepareHumanHandVoiceTimingBadTiming(`${path}.keyTiming`, [keyTiming.attack, keyTiming.released],
        "the explicit attack and return keys require a keyboard note");
    if (fretTiming !== undefined && instrument.type !== "fretted")
      return prepareHumanHandVoiceTimingBadTiming(`${path}.fretTiming`, [fretTiming.stop], "an explicit stop requires a fretted note");
    if (keyTiming === undefined) {
      const span: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(`${path}.duration`, duration, {
        kind: "range", minimum: 0, maximum: null, unit: "s", open: "minimum",
      });
      if (!span.success) return span;
      if (release <= at)
        return refuseHumanMotion({
          kind: "parameter", axis: `${path}.duration`, value: duration,
          reason: "the duration does not advance the score clock", fix: "lengthen the note",
        });
    } else {
      const { attack, released } = keyTiming;
      if (attack < 0 || attack >= at || at > release || release >= released)
        return prepareHumanHandVoiceTimingBadTiming(`${path}.keyTiming`, [attack, at, release, released],
          "key travel needs an increasing attack, bottom, release and return with an optional hold");
      return { success: true, value: { at, release, contact: attack, clear: released, attack, released } };
    }
    if (fretTiming !== undefined) {
      const { stop, sound, site } = fretTiming;
      if (stop < 0 || stop > at || (sound !== undefined &&
          (instrument.type !== "fretted" || instrument.sound === "none" || sound < at || sound >= release)))
        return prepareHumanHandVoiceTimingBadTiming(`${path}.fretTiming`, [stop, at, sound ?? at, release],
          "fret the string by the beat and sound it before the stopping finger releases");
      return { success: true, value: {
        at, release, contact: stop, clear: release,
        ...(sound === undefined ? {} : { sound }),
        ...(site === undefined ? {} : { site }),
      } };
    }
    return { success: true, value: { at, release, contact: at, clear: release } };
  }
}
