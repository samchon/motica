import type {
  IAutoMovieMotionHumanActionContext,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { defineHumanCuts } from "../action-cuts/defineHumanCuts";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanTrace } from "../../authoring/AutoMovieMotionHumanTrace";
import type { AutoMovieMotionHumanEveryday } from "../../everyday/AutoMovieMotionHumanEveryday";

/**
 * Reach a fixed screen, swipe along its local X axis and withdraw.
 */
export function everydaySwipeTouchscreen(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanEveryday.ISwipeTouchscreen>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const { prop, screen, from, to, hand = "right", duration = 0.2851, approach, withdraw }: AutoMovieMotionHumanEveryday.ISwipeTouchscreen =
    context.params;
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"approach" | "touchIn" | "touchOut" | "withdrawn">> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      { name: "approach", length: approach, fixed: true, event: false },
      { name: "touchIn", length: duration, fixed: true },
      { name: "touchOut", length: withdraw, fixed: true },
      { name: "withdrawn", length: 0 },
    ],
  });
  if (!clock.success) return clock;
  const phases: typeof clock.value = clock.value;
  const prepared: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    parts: [
      AutoMovieMotionHumanTrace.swipe(context, {
        phases,
        at: ["touchIn", "touchOut"],
        travel: ["approach", "withdrawn"],
        side: hand,
        screen: { type: "site", entity: prop, site: screen },
        from,
        to,
      }),
    ],
    decisive: "touchOut",
    interrupts: defineHumanCuts({
      rows: [{ target: "any", window: { start: "withdrawn", end: 1 } }],
    }),
  });
  return clock.warnings === undefined ? prepared : {
    ...prepared,
    warnings: [...clock.warnings, ...(prepared.warnings ?? [])],
  };
}
