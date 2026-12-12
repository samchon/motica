import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type { IAutoMovieResult, IAutoMovieMotionError } from "@automovie/interface";
import { defineHumanCuts } from "../action-cuts/defineHumanCuts";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanHand,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanPose,
  AutoMovieMotionHumanRepeat,
} from "../../authoring/index";
import type { AutoMovieMotionHumanPlay } from "../../play/AutoMovieMotionHumanPlay";
import { PUMPS } from "./PUMPS";
import { SIGNS } from "./SIGNS";
import { admitHumanEntryBase } from "../action-entry/requireHumanEntryBase";
import { admitHumanEntryFreeHand } from "../action-entry/requireHumanEntryFreeHand";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";

/**
 * Pump a fist three times, then show a selected rock-paper-scissors sign.
 */
export function playRockPaperScissors(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanPlay.IRockPaperScissors>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const { side, sign, flexion, pump } = context.params;
  const entered: ReturnType<typeof admitHumanEntryBase> = admitHumanEntryBase(context, ["standing", "seated"]);
  if (!entered.success) return entered;
  const hand: ReturnType<typeof admitHumanEntryFreeHand> = admitHumanEntryFreeHand(context, { side, axis: "side" });
  if (!hand.success) return hand;
  const range = { kind: "range", minimum: 0, maximum: null, unit: "s", open: "minimum" } as const;
  const beatTime: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("beat", context.params.beat, range);
  const held: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("hold", context.params.hold, range);
  if (!beatTime.success || !held.success)
    return {
      success: false, value: null,
      errors: [...(beatTime.success ? [] : beatTime.errors), ...(held.success ? [] : held.errors)],
    };
  const beat: number = beatTime.value;
  const hold: number = held.value;
  const timing: IAutoMovieResult<IAutoMovieMotionHumanPhases<
    | "start"
    | "prepare"
    | "pump1"
    | "pump2"
    | "pump3"
    | "present"
    | "reveal"
    | "relax"
    | "end"
  >, IAutoMovieMotionError, null> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      { name: "prepare", length: beat, fixed: true, event: false },
      { name: "pump1", length: beat, fixed: true },
      { name: "pump2", length: beat, fixed: true },
      { name: "pump3", length: beat, fixed: true },
      { name: "present", length: beat, fixed: true, event: false },
      { name: "reveal", length: hold, fixed: true },
      { name: "relax", length: beat, fixed: true },
    ],
  });
  if (!timing.success) return withContactWarnings(timing, entered, hand, beatTime, held);
  const phases: IAutoMovieMotionHumanPhases<
    | "start"
    | "prepare"
    | "pump1"
    | "pump2"
    | "pump3"
    | "present"
    | "reveal"
    | "relax"
    | "end"
  > = timing.value;
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    parts: [
      AutoMovieMotionHumanPose.add(context, {
        phases,
        start: "start",
        end: "end",
        rise: beat,
        fall: beat,
        angles: { [`${side}LowerArm`]: [flexion, 0, 0] },
      }),
      ...PUMPS.map(([start, end]) =>
        AutoMovieMotionHumanRepeat.of(context, {
          phases,
          start,
          end,
          count: 1,
          stroke: {
            type: "joint",
            angles: { [`${side}LowerArm`]: [pump, 0, 0] },
          },
        }),
      ),
      AutoMovieMotionHumanHand.sequence(context, {
        phases,
        side,
        keys: [
          { time: "pump1", digits: SIGNS.rock, stop: true },
          { time: "present", digits: SIGNS.rock, stop: true },
          { time: "reveal", digits: SIGNS[sign], stop: true },
          { time: "relax", digits: SIGNS[sign], stop: true },
        ],
        back: "end",
      }),
    ],
    decisive: "reveal",
    interrupts: defineHumanCuts({
      rows: [{ target: "gesture", window: "fromRelax", blend: "smooth" }],
    }),
  }), entered, hand, beatTime, held, timing);
}
