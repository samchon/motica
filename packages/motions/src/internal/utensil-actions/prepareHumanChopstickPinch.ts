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
} from "../../authoring";
import type {
  AutoMovieMotionHumanUtensilTasks,
} from "../../tasks/AutoMovieMotionHumanUtensilTasks";
import { prepareRepeatGripCut } from "../prop-custody/prepareRepeatGripCut";

/**
 * Stage one timed pinch with the held chopsticks.
 *
 * @see https://pmc.ncbi.nlm.nih.gov/articles/PMC6938489/
 */
export function prepareHumanChopstickPinch(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanUtensilTasks.IPinchChopsticks>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const { chopsticks, side, indexSite, pinchSeconds, dwellSeconds, openSeconds }: AutoMovieMotionHumanUtensilTasks.IPinchChopsticks =
    context.params;
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"closing" | "pinched" | "opening">> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      { name: "closing", length: pinchSeconds, fixed: true, event: false },
      { name: "pinched", length: dwellSeconds, fixed: true },
      { name: "opening", length: openSeconds, fixed: true },
    ],
  });
  if (!clock.success) return clock;
  const phases: IAutoMovieMotionHumanPhases<"start" | "closing" | "pinched" | "opening" | "end"> = clock.value;
  const custody: ReturnType<typeof AutoMovieMotionHumanCustody.prepareCarry> = AutoMovieMotionHumanCustody.prepareCarry(context, {
    phases,
    prop: chopsticks,
    sides: [side],
    start: "start",
    end: "end",
  });
  return AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    parts: [
      custody,
      ...(custody.success ? [AutoMovieMotionHumanHand.driveHeld(context, {
        phases,
        prop: chopsticks,
        side,
        by: { digit: "index", site: indexSite },
        start: "start",
        time: "pinched",
        holdEnd: "opening",
        end: "end",
      })] : []),
    ],
    decisive: "pinched",
    family: "pinchChopsticks",
    interrupts: prepareRepeatGripCut("pinchChopsticks"),
  });
}
