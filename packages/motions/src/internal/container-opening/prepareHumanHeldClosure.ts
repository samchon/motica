import { withContactWarnings } from "../partner-contact/withContactWarnings";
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

/** Guide a held lid or cap while maintaining the container's support. */
export function prepareHumanHeldClosure(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanUtensilTasks.IClosureCourse>,
  vessel: string,
  closure: string,
  family: "openJar" | "openBottle",
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const { frame, side, steady, loosened, lifted, turnSeconds, liftSeconds } =
    context.params;
  type Clock = IAutoMovieMotionHumanPhases<"start" | "turn" | "loosened" | "opened" | "end">;
  const timed: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"turn" | "loosened" | "opened">> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "turn", length: turnSeconds, fixed: true, event: false },
        { name: "loosened", length: liftSeconds, fixed: true },
        { name: "opened", length: 0, fixed: true },
      ],
    });
  if (!timed.success) return timed;
  const phases: Clock = timed.value;
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    parts: [
      AutoMovieMotionHumanCustody.prepareCarry(context, {
        phases,
        prop: vessel,
        sides: [steady],
        start: "start",
        end: "end",
      }),
      AutoMovieMotionHumanCustody.move(context, {
        phases,
        prop: closure,
        lead: side,
        frame,
        path: [
          { time: "loosened", pose: loosened },
          { time: "opened", pose: lifted },
        ],
      }),
    ],
    decisive: "opened",
    family,
  }), timed);
}
