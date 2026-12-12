import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPhases,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanHand,
  AutoMovieMotionHumanPhases,
} from "../../authoring/index";
import type { AutoMovieMotionHumanExpressive } from "../../expressive/AutoMovieMotionHumanExpressive";
import { admitHumanEntryFreeHand } from "../action-entry/requireHumanEntryFreeHand";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import type { ILetterCue } from "./ILetterCue";
import { recoveryCuts } from "./recoveryCuts";

import { withContactWarnings } from "../partner-contact/withContactWarnings";

/**
 * Fingerspell an authored phrase with one already raised hand.
 */
export function expressiveFingerspell(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanExpressive.IFingerspell>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const { side, letters, approach, recover } = context.params;
  const hand: ReturnType<typeof admitHumanEntryFreeHand> = admitHumanEntryFreeHand(context, { side, axis: "side" });
  if (!hand.success) return hand;
  const arrival: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("approach", approach, {
    kind: "range", minimum: 0, maximum: null, unit: "s", open: "minimum",
  });
  if (!arrival.success) return arrival;
  const cues: readonly ILetterCue[] = letters.map(
    (letter: AutoMovieMotionHumanExpressive.ILetter, i: number): ILetterCue => ({
      ...letter,
      name: `letter.${i + 1}`,
    }),
  );
  const last: string = cues.at(-1)!.name;
  const timed: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<string>> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        {
          name: "approach",
          length: arrival.value,
          fixed: true,
          event: false,
        },
        ...cues.map(
          ({ name, duration }: ILetterCue): IAutoMovieMotionHumanPhases.IPhase => ({
            name,
            length: duration,
            fixed: true,
          }),
        ),
        { name: "spellingEnded", length: recover, fixed: true },
      ],
    });
  if (!timed.success) return withContactWarnings(timed, hand, arrival);
  const phases: IAutoMovieMotionHumanPhases<string> = timed.value;
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    parts: [
      AutoMovieMotionHumanHand.sequence(context, {
        phases,
        side,
        keys: [
          ...cues.map(
            ({ name, digits }: ILetterCue): IAutoMovieMotionHumanHand.ISequenceKey<string> => ({
              time: name,
              digits,
              stop: name === last,
            }),
          ),
          { time: "spellingEnded", digits: [], stop: true },
        ],
        back: "end",
      }),
    ],
    family: "fingerspell",
    decisive: last,
    interrupts: recoveryCuts("spellingEnded"),
  }), hand, arrival, timed);
}
