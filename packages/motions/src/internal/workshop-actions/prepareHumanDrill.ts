import type {
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanCustody,
  AutoMovieMotionHumanHand,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanTrace,
} from "../../authoring";
import type {
  AutoMovieMotionHumanUtensilTasks,
} from "../../tasks/AutoMovieMotionHumanUtensilTasks";
import { prepareRepeatGripCut } from "../prop-custody/prepareRepeatGripCut";

/**
 * Stage trigger travel and material bit feed on the same clock.
 *
 * @see https://www.bosch-professional.com/binary/manualsmedia/o479476v21_160992A9WR_202408.pdf#page=12
 */
export function prepareHumanDrill(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanUtensilTasks.IDrill>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const {
    drill: tool, side, trigger, bit, work, ready, depth, squeezeSeconds,
    feedSeconds, withdrawSeconds, releaseSeconds,
  }: AutoMovieMotionHumanUtensilTasks.IDrill = context.params;
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"squeeze" | "feed" | "fed" | "withdrawn">> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "squeeze", length: squeezeSeconds, fixed: true, event: false },
        { name: "feed", length: feedSeconds, fixed: true },
        { name: "fed", length: withdrawSeconds, fixed: true },
        { name: "withdrawn", length: releaseSeconds, fixed: true },
      ],
    });
  if (!clock.success) return clock;
  const phases: IAutoMovieMotionHumanPhases<"start" | "squeeze" | "feed" | "fed" | "withdrawn" | "end"> = clock.value;
  const ratio: (seconds: number) => number = phases.linear("feed", "withdrawn");
  const base: IAutoMovieMotionHumanPreparedPart = AutoMovieMotionHumanBase.entered(context, { phases });
  const held: ReturnType<typeof AutoMovieMotionHumanCustody.prepareCarry> = AutoMovieMotionHumanCustody.prepareCarry(context, {
    phases,
    prop: tool,
    sides: [side],
    start: "start",
    end: "end",
  });
  if (!held.success)
    return AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base,
      parts: [held],
    });
  const drive: ReturnType<typeof AutoMovieMotionHumanHand.driveHeld> = AutoMovieMotionHumanHand.driveHeld(context, {
    phases,
    prop: tool,
    side,
    by: { digit: "index", site: trigger },
    start: "start",
    time: "feed",
    holdEnd: "withdrawn",
    end: "end",
  });
  if (!drive.success)
    return AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base,
      parts: [held, drive],
    });
  return AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base,
    parts: [
      held,
      drive,
      AutoMovieMotionHumanTrace.along(context, {
        phases,
        start: "feed",
        end: "withdrawn",
        frame: work,
        effector: { type: "held", prop: tool, site: bit },
        path: { type: "polyline", points: [ready, depth, ready] },
        ratios: [0, ratio(phases.time("fed")), 1],
      }),
    ],
    decisive: "fed",
    family: "drill",
    interrupts: prepareRepeatGripCut("drill"),
  });
}
