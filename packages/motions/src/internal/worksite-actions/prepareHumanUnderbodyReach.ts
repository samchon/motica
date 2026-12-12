import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanReach,
} from "../../authoring";
import type { AutoMovieMotionHumanTasks } from "../../tasks/AutoMovieMotionHumanTasks";
import { admitHumanEntryFreeHand } from "../action-entry/requireHumanEntryFreeHand";
import { withContactWarnings } from "../partner-contact/withContactWarnings";

/**
 * Place the working palm while preserving the lying supports.
 *
 * @see https://www.ccohs.ca/oshanswers/safety_haz/garages/working_under.html
 */
export function prepareHumanUnderbodyReach(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanTasks.IWorkUnderCar>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const { side, target, approachSeconds, holdSeconds, withdrawSeconds }: AutoMovieMotionHumanTasks.IWorkUnderCar =
    context.params;
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"approach" | "contact" | "withdraw">> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      { name: "approach", length: approachSeconds, fixed: true, event: false },
      { name: "contact", length: holdSeconds, fixed: true },
      { name: "withdraw", length: withdrawSeconds, fixed: true },
    ],
  });
  if (!clock.success) return clock;
  const phases: IAutoMovieMotionHumanPhases<"start" | "approach" | "contact" | "withdraw" | "end"> = clock.value;
  const base: ReturnType<typeof AutoMovieMotionHumanBase.lie> =
    withContactWarnings(AutoMovieMotionHumanBase.lie(context, { phases }), clock);
  if (!base.success) return base;
  const free: ReturnType<typeof admitHumanEntryFreeHand> = admitHumanEntryFreeHand(context, { side, axis: "side" });
  if (!free.success) return AutoMovieMotionHumanAuthoring.prepareResult(context, { phases, base, parts: [free] });
  return AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base,
    parts: [
      AutoMovieMotionHumanReach.arm(context, {
        phases,
        side,
        recourse: [],
        back: "end",
        stages: [
          {
            type: "goal",
            start: "contact",
            end: "withdraw",
            touch: true,
            goal: {
              effector: { type: "hand", side, surface: "palm" },
              target,
              align: "contact",
              track: "frozen",
            },
          },
        ],
      }),
    ],
    decisive: "contact",
  });
}
