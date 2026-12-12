import type {
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanCustody,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanTrace,
} from "../../authoring";
import type {
  AutoMovieMotionHumanUtensilTasks,
} from "../../tasks/AutoMovieMotionHumanUtensilTasks";
import { prepareRepeatGripCut } from "../prop-custody/prepareRepeatGripCut";

/**
 * Stage the cutting course over the fork's support.
 *
 * @see https://pmc.ncbi.nlm.nih.gov/articles/PMC3932548/
 */
export function prepareHumanCutWithKnifeAndFork(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanUtensilTasks.ICutWithKnifeAndFork>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const { knife, knifeSide, blade, fork, forkSide, course, path, seconds }: AutoMovieMotionHumanUtensilTasks.ICutWithKnifeAndFork =
    context.params;
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"cutStart" | "cutEnd">> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "cutStart", length: seconds, fixed: true },
        { name: "cutEnd", length: 0, fixed: true },
      ],
    });
  if (!clock.success) return clock;
  const phases: IAutoMovieMotionHumanPhases<"start" | "cutStart" | "cutEnd" | "end"> = clock.value;
  const base: IAutoMovieMotionHumanPreparedPart = AutoMovieMotionHumanBase.entered(context, { phases });
  const steady: ReturnType<typeof AutoMovieMotionHumanCustody.prepareCarry> = AutoMovieMotionHumanCustody.prepareCarry(context, {
    phases,
    prop: fork,
    sides: [forkSide],
    start: "start",
    end: "end",
  });
  const held: ReturnType<typeof AutoMovieMotionHumanCustody.prepareCarry> = AutoMovieMotionHumanCustody.prepareCarry(context, {
    phases,
    prop: knife,
    sides: [knifeSide],
    start: "start",
    end: "end",
  });
  if (!steady.success || !held.success)
    return AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base,
      parts: !steady.success && held.success ? [held, steady] : [steady, held],
    });
  return AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base,
    parts: [
      steady,
      held,
      AutoMovieMotionHumanTrace.along(context, {
        phases,
        start: "cutStart",
        end: "cutEnd",
        frame: course,
        effector: { type: "held", prop: knife, site: blade },
        path,
      }),
    ],
    decisive: "cutEnd",
    family: "cutWithKnifeAndFork",
    interrupts: prepareRepeatGripCut("cutWithKnifeAndFork"),
  });
}
