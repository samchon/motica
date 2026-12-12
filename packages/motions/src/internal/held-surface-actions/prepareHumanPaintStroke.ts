import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type { IAutoMovieResult, IAutoMovieMotionError } from "@automovie/interface";
import type {
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanEffectorHeld,
  IAutoMovieMotionHumanPhases,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanCustody,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanTrace,
} from "../../authoring";
import type { AutoMovieMotionHumanTasks } from "../../tasks/AutoMovieMotionHumanTasks";
import { prepareRepeatGripCut } from "../prop-custody/prepareRepeatGripCut";
import { humanStrokeSideOf } from "../repeat-placement/humanStrokeSideOf";

/**
 * Stage a held brush's paced material stroke.
 *
 * @see https://www.benjaminmoore.com/en-ca/interior-exterior-paints-stains/how-to-advice/painting-101/paint-trim
 */
export function prepareHumanPaintStroke(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanTasks.IPaintStroke>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const { brush, tip, surface, path, seconds }: AutoMovieMotionHumanTasks.IPaintStroke =
    context.params;
  const timing: IAutoMovieResult<IAutoMovieMotionHumanPhases<"start" | "stroke" | "end">, IAutoMovieMotionError, null> = AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [{ name: "stroke", length: seconds, fixed: true }],
    });
  if (!timing.success) return timing;
  const phases: IAutoMovieMotionHumanPhases<"start" | "stroke" | "end"> = timing.value;
  const effector: IAutoMovieMotionHumanEffectorHeld = {
    type: "held",
    prop: brush,
    site: tip,
  };
  const holder: ReturnType<typeof humanStrokeSideOf> = humanStrokeSideOf(context, effector);
  const base: IAutoMovieMotionHumanPreparedPart = AutoMovieMotionHumanBase.entered(context, { phases });
  if (!holder.success)
    return AutoMovieMotionHumanAuthoring.prepareResult(context, { phases, base, parts: [holder] });
  const held: ReturnType<typeof AutoMovieMotionHumanCustody.prepareCarry> = AutoMovieMotionHumanCustody.prepareCarry(context, {
    phases,
    prop: brush,
    sides: [holder.value],
    start: "start",
    end: "end",
  });
  if (!held.success)
    return AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base,
      parts: [held],
    });
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base,
    parts: [
      // The hand that holds the brush keeps it through the stroke.
      held,
      AutoMovieMotionHumanTrace.along(context, {
        phases,
        start: "stroke",
        end: "end",
        frame: surface,
        effector,
        path,
      }),
    ],
    decisive: "stroke",
    family: "paintStroke",
    interrupts: prepareRepeatGripCut("paintStroke"),
  }), timing);
}
