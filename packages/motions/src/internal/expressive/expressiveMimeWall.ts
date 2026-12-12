import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanReach,
} from "../../authoring/index";
import type { AutoMovieMotionHumanExpressive } from "../../expressive/AutoMovieMotionHumanExpressive";
import { admitHumanEntryFreeHand } from "../action-entry/requireHumanEntryFreeHand";
import { recoveryCuts } from "./recoveryCuts";

import { withContactWarnings } from "../partner-contact/withContactWarnings";

/**
 * Place one flat palm against an imaginary wall, pause and withdraw.
 */
export function expressiveMimeWall(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanExpressive.IMimeWall>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const { side, wall, approach, hold, recover } = context.params;
  const hand: ReturnType<typeof admitHumanEntryFreeHand> =
    admitHumanEntryFreeHand(context, { side, axis: "side" });
  if (!hand.success) return hand;
  const timed: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<
    "approach" | "wallTouched" | "wallReleased"
  >> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      { name: "approach", length: approach, fixed: true, event: false },
      { name: "wallTouched", length: hold, fixed: true },
      { name: "wallReleased", length: recover, fixed: true },
    ],
  });
  if (!timed.success) return withContactWarnings(timed, hand);
  const phases: IAutoMovieMotionHumanPhases<
    "approach" | "wallTouched" | "wallReleased" | "start" | "end"
  > = timed.value;
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    parts: [
      AutoMovieMotionHumanReach.arm(context, {
        phases,
        side,
        shape: "flat",
        recourse: [],
        stages: [
          {
            type: "goal",
            goal: {
              effector: { type: "hand", side, surface: "palm" },
              target: wall,
              align: "contact",
              freedom: {
                type: "slab",
                normal: { x: 0, y: 1, z: 0 },
                of: wall,
              },
            },
            start: "wallTouched",
            end: "wallReleased",
            touch: true,
          },
        ],
        back: "end",
      }),
    ],
    family: "mimeWall",
    decisive: "wallTouched",
    interrupts: recoveryCuts("wallReleased"),
  }), hand, timed);
}
