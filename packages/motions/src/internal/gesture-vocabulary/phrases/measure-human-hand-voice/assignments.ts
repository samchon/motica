import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieAffordance,
  IAutoMovieMotionHumanPropReader,
} from "@automovie/interface";

import type { IHumanVoiceTiming as IPrepareHumanHandVoiceTimingHumanVoiceTiming } from "../prepare-human-hand-voice-timing/IHumanVoiceTiming";
import type { IAssignment as IMeasureHumanHandVoiceAssignment } from "./IAssignment";
import type { ISpot as IMeasureHumanHandVoiceSpot } from "./ISpot";
import type { Instrument as MeasureHumanHandVoiceInstrument } from "./Instrument";
import type { Note as MeasureHumanHandVoiceNote } from "./Note";
import type { Surface as MeasureHumanHandVoiceSurface } from "./Surface";
import { TIPS as MEASURE_HUMAN_HAND_VOICE_TIPS } from "./TIPS";
import { missing as measureHumanHandVoiceMissing } from "./missing";
import { refuseHumanMotion } from "../../../human-refusal-diagnostics/refuseHumanMotion";
import { tipOf as measureHumanHandVoiceTipOf } from "./tipOf";
import { admitHumanNumericRange } from "../../../human-refusal-diagnostics/admitHumanNumericRange";

/** List the finger assignments that can play one note. */
export function assignments(
  instrument: MeasureHumanHandVoiceInstrument,
  { prop }: IAutoMovieMotionHumanPropReader,
  note: MeasureHumanHandVoiceNote,
  index: number,
  timing: IPrepareHumanHandVoiceTimingHumanVoiceTiming,
  sides: readonly AutoMovieHumanSide[],
  fingers: Readonly<Record<AutoMovieHumanSide, readonly MeasureHumanHandVoiceSurface[]>>,
  piano: boolean,
): IAutoMovieResult<IMeasureHumanHandVoiceAssignment[], IAutoMovieMotionError, null> {
  const stop: AutoMovieHumanSide = instrument.type === "fretted"
    ? (instrument.stop ?? "left")
    : "left";
  const eligible: readonly AutoMovieHumanSide[] = instrument.type === "fretted"
    ? sides.filter((side: AutoMovieHumanSide): boolean => side === stop)
    : sides;
  if (note.side !== undefined && !eligible.includes(note.side)) return refuseHumanMotion({
    kind: "parameter", axis: `notes[${index}].side`, value: note.side,
    reason: "the score does not assign this hand to the note's instrument surface",
    fix: "enable the playing hand or choose an assigned hand",
  });
  const hand: readonly AutoMovieHumanSide[] = note.side === undefined
    ? eligible
    : [note.side];
  // The stock upright labels its buttons key1..key88 from A0
  // (AutoMovie 326d7b44d1f28a1a4a0b26b2ca7b78c78217692c, AutoMovieArchetypeUprightPiano).
  if (piano) {
    const key: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(`notes[${index}].pitch`, note.pitch, {
      kind: "range", minimum: 21, maximum: 108, unit: "",
    });
    if (!key.success) return key;
  }
  if (instrument.type === "fretted" && timing.site !== undefined &&
      !instrument.strings.some(({ site }): boolean => site === timing.site))
    return refuseHumanMotion({
      kind: "parameter", axis: `notes[${index}].fretTiming.site`, value: timing.site,
      reason: "the selected string is outside the declared tuning",
      fix: "name one of the instrument's declared strings",
    });
  const spots: readonly IMeasureHumanHandVoiceSpot[] = instrument.type === "fretted"
    ? instrument.strings.map(({ site, pitch }): IMeasureHumanHandVoiceSpot => ({ site, fret: note.pitch - pitch }))
      .filter(({ site, fret }: IMeasureHumanHandVoiceSpot): boolean =>
        (timing.site === undefined || site === timing.site) && fret! >= 0 && fret! <= instrument.frets)
    : [{ site: `${instrument.type === "keys" ? "key" : "string"}${piano ? note.pitch - 20 : note.pitch}` }];
  if (spots.length === 0) return refuseHumanMotion({
    kind: "parameter", axis: `notes[${index}].pitch`, value: note.pitch,
    reason: "the pitch lies outside every string's fretted range",
    fix: "choose a pitch within the declared tuning and fret count",
  });
  for (const { site } of spots)
    if (prop.points[site] === undefined && !prop.affordances?.some((item: IAutoMovieAffordance): boolean => item.id === site))
      return measureHumanHandVoiceMissing(instrument.prop, site, "the instrument lacks a named playing site");
  const choices: IMeasureHumanHandVoiceAssignment[] = spots.flatMap(({ site, fret }: IMeasureHumanHandVoiceSpot): IMeasureHumanHandVoiceAssignment[] =>
    hand.flatMap((side: AutoMovieHumanSide): IMeasureHumanHandVoiceAssignment[] => {
      const base: Omit<IMeasureHumanHandVoiceAssignment, "finger"> = {
        index, side, site, pitch: note.pitch, at: timing.contact, release: timing.clear,
        ...(fret === undefined ? {} : { fret }),
      };
      if (fret === 0) return note.digit === undefined ? [{ ...base, finger: 0 }] : [];
      const digits: readonly MeasureHumanHandVoiceSurface[] = note.digit === undefined
        ? fingers[side].filter((digit: MeasureHumanHandVoiceSurface): boolean =>
            instrument.type !== "fretted" || digit !== "thumbTip",
          )
        : fingers[side].includes(measureHumanHandVoiceTipOf(note.digit)) ? [note.digit] : [];
      return digits.map((digit: MeasureHumanHandVoiceSurface): IMeasureHumanHandVoiceAssignment => ({
        ...base, digit, finger: MEASURE_HUMAN_HAND_VOICE_TIPS.indexOf(measureHumanHandVoiceTipOf(digit)) + 1,
      }));
    }),
  );
  return { success: true, value: choices };
}
