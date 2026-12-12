import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieAffordance,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPropReader,
} from "@automovie/interface";

import { SIDES as MEASURE_HUMAN_HAND_VOICE_SIDES } from "../../../reference-frames/SIDES";
import type { IHumanVoiceTiming as IPrepareHumanHandVoiceTimingHumanVoiceTiming } from "../prepare-human-hand-voice-timing/IHumanVoiceTiming";
import { prepare as prepareHumanHandVoiceTimingPrepare } from "../prepare-human-hand-voice-timing/prepare";
import type { IAssignment as IMeasureHumanHandVoiceAssignment } from "./IAssignment";
import type { IHumanHandVoice as IMeasureHumanHandVoiceHumanHandVoice } from "./IHumanHandVoice";
import type { IState as IMeasureHumanHandVoiceState } from "./IState";
import type { Note as MeasureHumanHandVoiceNote } from "./Note";
import type { Surface as MeasureHumanHandVoiceSurface } from "./Surface";
import type { Voiced as MeasureHumanHandVoiceVoiced } from "./Voiced";
import { assignments as measureHumanHandVoiceAssignments } from "./assignments";
import { cheaper as measureHumanHandVoiceCheaper } from "./cheaper";
import { compatible as measureHumanHandVoiceCompatible } from "./compatible";
import { fretSpan as measureHumanHandVoiceFretSpan } from "./fretSpan";
import { instrumentDigits } from "./instrumentDigits";
import { instrumentProp as measureHumanHandVoiceInstrumentProp } from "./instrumentProp";
import { isUprightPiano as measureHumanHandVoiceIsUprightPiano } from "./isUprightPiano";
import { joins as measureHumanHandVoiceJoins } from "./joins";
import { midi as measureHumanHandVoiceMidi } from "./midi";
import { missing as measureHumanHandVoiceMissing } from "./missing";
import { prepareApproach } from "./prepareApproach";
import { transition as measureHumanHandVoiceTransition } from "./transition";
import { admitHumanNumericRange } from "../../../human-refusal-diagnostics/admitHumanNumericRange";
import { refuseHumanMotion } from "../../../human-refusal-diagnostics/refuseHumanMotion";
import { locateHumanFrameFailure } from "../../../reference-frames/locateHumanFrameFailure";

/**
 * Choose a path through simultaneous string/fret/finger states as in
 * Radisavljevic and Driessen, ICMC 2004, section 2. Keys reuse the practical
 * finger spans from Parncutt et al. 1997, Appendix. Sustained notes keep their
 * assignments across boundaries. Among feasible paths prefer smaller fretted
 * spans, then smaller pitch changes. The final tie cost prefers the playing
 * hand nearer its sites at entry.
 */
export function measure(
  context: IAutoMovieMotionHumanActionContext,
  { instrument, notes, sides = MEASURE_HUMAN_HAND_VOICE_SIDES }: IAutoMovieMotionHumanHand.IMeasureVoice,
): IAutoMovieResult<IMeasureHumanHandVoiceHumanHandVoice, IAutoMovieMotionError, null> {
  const errors: IAutoMovieMotionError[] = [];
  function collect<T>(result: IAutoMovieResult<T, IAutoMovieMotionError, null>, time: number = 0): void {
    if (!result.success)
      errors.push(...locateHumanFrameFailure(result, context.subject, context.offset + time).errors);
  }
  if (notes.length === 0) collect(refuseHumanMotion({
    kind: "parameter", axis: "notes", value: 0,
    reason: "a score needs at least one note", fix: "add a note",
  }));
  if (sides.length === 0) collect(refuseHumanMotion({
    kind: "parameter", axis: "sides", value: sides,
    reason: "the score has no playing hand", fix: "name one or both hands",
  }));
  const prop: ReturnType<typeof measureHumanHandVoiceInstrumentProp> =
    measureHumanHandVoiceInstrumentProp(context, instrument.prop);
  collect(prop);
  const timing: ReturnType<typeof prepareHumanHandVoiceTimingPrepare> =
    prepareHumanHandVoiceTimingPrepare(instrument, notes, context.offset);
  collect(timing);
  if (instrument.type === "keys")
    collect(admitHumanNumericRange("instrument.travel", instrument.travel, {
      kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "m",
    }));
  if (instrument.type === "fretted") {
    collect(admitHumanNumericRange("instrument.frets", instrument.frets, {
      kind: "range", minimum: 1, maximum: null, whole: true, unit: "",
    }));
    const sounding: AutoMovieHumanSide = (instrument.stop ?? "left") === "left"
      ? "right"
      : "left";
    if (sides.length !== 0 && instrument.sound !== "none" && !sides.includes(sounding))
      collect(refuseHumanMotion({
        kind: "parameter", axis: "sides", value: sides,
        reason: "the instrument needs a separate sounding hand",
        fix: "enable the sounding hand or ask for fretting only",
      }));
    for (const [index, { site, pitch }] of instrument.strings.entries()) {
      collect(measureHumanHandVoiceMidi(`instrument.strings[${index}].pitch`, pitch));
      if (!prop.success) continue;
      const string: IAutoMovieAffordance | undefined = prop.value.prop.affordances?.find(
        (affordance: IAutoMovieAffordance): boolean => affordance.id === site,
      );
      if (string?.length === undefined || string.length <= 0)
        collect(measureHumanHandVoiceMissing(instrument.prop, site, "a string needs an affordance with its open length"));
    }
  }
  for (const [index, note] of notes.entries())
    collect(measureHumanHandVoiceMidi(`notes[${index}].pitch`, note.pitch), Math.max(0, note.time));
  if (!prop.success || !timing.success || errors.length !== 0)
    return { success: false, value: null, errors };
  const reader: IAutoMovieMotionHumanPropReader = prop.value;
  const clock: readonly IPrepareHumanHandVoiceTimingHumanVoiceTiming[] = timing.value;
  const piano: boolean = instrument.type === "keys" && measureHumanHandVoiceIsUprightPiano(reader);
  const hands: readonly AutoMovieHumanSide[] = MEASURE_HUMAN_HAND_VOICE_SIDES.filter(
    (side: AutoMovieHumanSide): boolean => sides.includes(side),
  );
  const fingers: Record<AutoMovieHumanSide, readonly MeasureHumanHandVoiceSurface[]> = {
    left: instrumentDigits(context, "left"),
    right: instrumentDigits(context, "right"),
  };
  const approach: ReturnType<typeof prepareApproach> = prepareApproach(context, reader);
  const order: number[] = [...clock.keys()];
  if (clock.some(({ at, contact }): boolean => at !== contact))
    order.sort((a: number, b: number): number => clock[a]!.contact - clock[b]!.contact);
  let frontier: readonly IMeasureHumanHandVoiceState[] = [
    { active: [], span: 0, motion: 0, approach: 0 },
  ];
  let release: number = 0;
  for (const [position, index] of order.entries()) {
    const note: MeasureHumanHandVoiceNote = notes[index]!;
    const cue: IPrepareHumanHandVoiceTimingHumanVoiceTiming = clock[index]!;
    const path: string = `notes[${index}]`;
    release = Math.max(release, cue.clear);
    const assigned: ReturnType<typeof measureHumanHandVoiceAssignments> = measureHumanHandVoiceAssignments(
      instrument,
      reader,
      note,
      index,
      cue,
      hands,
      fingers,
      piano,
    );
    collect(assigned, note.time);
    if (!assigned.success || errors.length !== 0) continue;
    const choices: readonly IMeasureHumanHandVoiceAssignment[] = assigned.value;
    const onsetComplete: boolean = clock[order[position + 1]!]?.contact !== cue.contact;
    const approaches: number[] = choices.map(
      (choice: IMeasureHumanHandVoiceAssignment): number =>
        choice.finger === 0 ? 0 : approach(choice.site, choice.side),
    );
    const next: Map<string, IMeasureHumanHandVoiceState> = new Map();
    for (const state of frontier) {
      const active: readonly IMeasureHumanHandVoiceAssignment[] = state.active.filter(
        (item: IMeasureHumanHandVoiceAssignment): boolean => item.release > cue.contact,
      );
      for (const [candidateIndex, choice] of choices.entries()) {
        if (!state.active.every((item: IMeasureHumanHandVoiceAssignment): boolean =>
          item.release < cue.contact ||
          (item.release === cue.contact
            ? measureHumanHandVoiceJoins(instrument, item, choice)
            : measureHumanHandVoiceCompatible(instrument, item, choice)),
        )) continue;
        const held: readonly IMeasureHumanHandVoiceAssignment[] = [
          ...active,
          choice,
        ];
        const candidate: IMeasureHumanHandVoiceState = {
          active: held,
          previous: state,
          choice,
          span: state.span + (onsetComplete ? measureHumanHandVoiceFretSpan(held) : 0),
          motion: state.motion + measureHumanHandVoiceTransition(instrument, state.choice, choice),
          approach: state.approach + approaches[candidateIndex]!,
        };
        const key: string = held.map(
          (item: IMeasureHumanHandVoiceAssignment): string => `${item.index}:${item.side}:${item.digit}:${item.site}`,
        ).join("|");
        const existing: IMeasureHumanHandVoiceState | undefined = next.get(key);
        if (existing === undefined || measureHumanHandVoiceCheaper(candidate, existing)) next.set(key, candidate);
      }
    }
    if (next.size === 0) return refuseHumanMotion({
      performer: context.subject,
      kind: "reach", axis: path, value: note.pitch,
      reason: "the note has no available site and digit within the simultaneous fingering",
      fix: "change the assignment, shorten overlapping notes or divide the chord between hands",
    }, context.offset + note.time);
    frontier = [...next.values()];
  }
  if (errors.length !== 0) return { success: false, value: null, errors };
  const voiced: MeasureHumanHandVoiceVoiced[] = [];
  let best: IMeasureHumanHandVoiceState = frontier.reduce(
    (a: IMeasureHumanHandVoiceState, b: IMeasureHumanHandVoiceState): IMeasureHumanHandVoiceState =>
      measureHumanHandVoiceCheaper(b, a) ? b : a,
  );
  while (best.choice !== undefined) {
    const { index, side, digit, site, fret }: IMeasureHumanHandVoiceAssignment = best.choice;
    voiced[index] = { side, site, ...(digit === undefined ? {} : { digit }), ...(fret === undefined ? {} : { fret }) };
    best = best.previous!;
  }
  const value: IMeasureHumanHandVoiceHumanHandVoice = {
    prop: reader,
    first: clock[order[0]!]!.contact,
    release,
    timing: clock,
    result: {
      notes: voiced,
      duration: release - notes[0]!.time,
      end: release,
    },
  };
  return { success: true, value };
}
