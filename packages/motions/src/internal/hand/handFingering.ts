import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanHand,
} from "@automovie/interface";

import type { IHumanTypingFinger } from "../device-touch/IHumanTypingFinger";
import { humanTypingFinger } from "../device-touch/humanTypingFinger";
import type { IFingered as IHumanFingeringFingered } from "../piano-playing/human-fingering/IFingered";
import { fingered as humanFingeringFingered } from "../piano-playing/human-fingering/fingered";
import { spans as humanFingeringSpans } from "../piano-playing/human-fingering/spans";
import { TIPS } from "./TIPS";
import { fingerContacts } from "./fingerContacts";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Choose the digit for each piano note, keystroke or press on a prop.
 */
export function handFingering<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanHand.IFingering<Instant>,
): IAutoMovieResult<readonly IAutoMovieMotionHumanHand.IAssignment[], IAutoMovieMotionError, null> {
  if (props.type === "sites") return fingerContacts(context, props);
  if (props.type === "typing") {
    const assigned: IAutoMovieMotionHumanHand.IAssignment[] = [];
    const errors: IAutoMovieMotionError[] = [];
    for (const [note, stroke] of props.keystrokes.entries()) {
      const finger: IHumanTypingFinger | undefined = humanTypingFinger(
          stroke.key,
        );
        if (finger === undefined)
          errors.push(toHumanMotionError({
          performer: context.subject,
            kind: "parameter",
            axis: `keystrokes[${note}].key`,
            value: stroke.key,
            reason:
              "the key is not one lower-case character printed on a US QWERTY key, nor the space bar",
            fix: 'name the unshifted key, one lower-case character, or " " for the space bar',
          }, context.offset));
      else assigned.push({ note, ...finger });
    }
    return errors.length === 0
      ? { success: true, value: assigned }
      : { success: false, value: null, errors };
  }
  const pitches: number[] = [];
  const errors: IAutoMovieMotionError[] = [];
  for (const [i, note] of props.notes.entries()) {
    if (note.pitch === undefined)
        errors.push(toHumanMotionError({
          performer: context.subject,
          kind: "parameter",
          axis: `notes[${i}].pitch`,
          value: i,
          reason:
            "a fingering is chosen from the notes' pitches, and this note has none",
          fix: "give every note its MIDI pitch",
        }, context.offset));
    else pitches.push(note.pitch);
  }
  if (errors.length !== 0) return { success: false, value: null, errors };
  const fingered: IHumanFingeringFingered | null = humanFingeringFingered(
    props.side,
    pitches,
  );
  if (fingered === null) {
    const k: number = pitches.findIndex(
      (p: number, i: number): boolean =>
        i + 1 < pitches.length &&
        [1, 2, 3, 4, 5].every((f: number): boolean =>
          [1, 2, 3, 4, 5].every(
            (g: number): boolean =>
              humanFingeringSpans(
                f,
                g,
                (props.side === "left" ? -1 : 1) * (pitches[i + 1]! - p),
              ) === Infinity,
          ),
        ),
    );
    return refuseHumanMotion({
      performer: context.subject,
      kind: "parameter",
      axis: "notes",
      value: k,
      reason: `no two fingers of one hand span the leap from note ${k} to note ${k + 1} without moving the hand`,
      fix: "split the passage at the leap and finger each part with its own call",
    }, context.offset);
  }
  return { success: true, value: fingered.fingers.map(
    (
      finger: number,
      note: number,
    ): IAutoMovieMotionHumanHand.IAssignment => ({
      note,
      side: props.side,
      digit: TIPS[finger - 1]!,
    }),
  ) };
}
