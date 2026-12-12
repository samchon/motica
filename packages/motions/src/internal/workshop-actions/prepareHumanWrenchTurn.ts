import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanCustody,
  AutoMovieMotionHumanPhases,
} from "../../authoring";
import type {
  AutoMovieMotionHumanUtensilTasks,
} from "../../tasks/AutoMovieMotionHumanUtensilTasks";

/**
 * Guide the held wrench through the authored turn keys.
 *
 * @see https://www.ccohs.ca/oshanswers/safety_haz/hand_tools/wrenches.html
 */
export function prepareHumanWrenchTurn(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanUtensilTasks.IWrenchTurn>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const { wrench, side, frame, via, turned, firstSeconds, finishSeconds }: AutoMovieMotionHumanUtensilTasks.IWrenchTurn =
    context.params;
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"turning" | "via" | "turned">> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "turning", length: firstSeconds, fixed: true, event: false },
        { name: "via", length: finishSeconds, fixed: true, event: false },
        { name: "turned", length: 0, fixed: true },
      ],
    });
  if (!clock.success) return clock;
  const phases: IAutoMovieMotionHumanPhases<"start" | "turning" | "via" | "turned" | "end"> = clock.value;
  return AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    parts: [
      AutoMovieMotionHumanCustody.move(context, {
        phases,
        prop: wrench,
        lead: side,
        frame,
        path: [
          { time: "via", pose: via },
          { time: "turned", pose: turned },
        ],
      }),
    ],
    decisive: "turned",
    family: "wrenchTurn",
  });
}
