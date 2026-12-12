import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanCustody,
  AutoMovieMotionHumanHand,
  AutoMovieMotionHumanPhases,
} from "../../authoring/index";
import type { AutoMovieMotionHumanExpressive } from "../../expressive/AutoMovieMotionHumanExpressive";
import { admitHumanEntryFreeHand } from "../action-entry/requireHumanEntryFreeHand";
import { admitHumanEntryHeld } from "../action-entry/requireHumanEntryHeld";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { recoveryCuts } from "./recoveryCuts";

import { withContactWarnings } from "../partner-contact/withContactWarnings";

/**
 * Open the apparently loaded hand for the reveal of a coin vanish.
 */
export function expressiveCoinVanishReveal(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanExpressive.ICoinVanishReveal>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const { side, coin, open, opening, display, recover } = context.params;
  const hand: ReturnType<typeof admitHumanEntryFreeHand> = admitHumanEntryFreeHand(context, { side, axis: "side" });
  if (!hand.success) return hand;
  const holder: ReturnType<typeof admitHumanEntryHeld> = admitHumanEntryHeld(context, {
    prop: coin,
    axis: "coin",
  });
  if (!holder.success) return holder;
  const duration: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("opening", opening, {
    kind: "range", minimum: 0, maximum: null, unit: "s", open: "minimum",
  });
  if (!duration.success) return duration;
  const timed: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<
    "opening" | "emptyHandShown" | "displayEnded"
  >> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      {
        name: "opening",
        length: duration.value,
        fixed: true,
        event: false,
      },
      { name: "emptyHandShown", length: display, fixed: true },
      { name: "displayEnded", length: recover, fixed: true },
    ],
  });
  if (!timed.success) return withContactWarnings(timed, hand, holder, duration);
  const phases: IAutoMovieMotionHumanPhases<
    "opening" | "emptyHandShown" | "displayEnded" | "start" | "end"
  > = timed.value;
  const carry: ReturnType<typeof AutoMovieMotionHumanCustody.prepareCarry> = AutoMovieMotionHumanCustody.prepareCarry(context, {
    phases,
    prop: coin,
    sides: [holder.value],
    start: "start",
    end: "end",
  });
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    parts: [
      carry,
      ...(carry.success ? [AutoMovieMotionHumanHand.sequence(context, {
        phases,
        side,
        keys: [
          { time: "emptyHandShown", digits: open, stop: true },
          { time: "displayEnded", digits: [], stop: true },
        ],
        back: "end",
      })] : []),
    ],
    family: "coinVanishReveal",
    decisive: "emptyHandShown",
    interrupts: recoveryCuts("displayEnded"),
  }), hand, holder, duration, timed);
}
