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
 * Follow a staged limb with the held roll's material site.
 *
 * @see https://www.stjohn.org.nz/first-aid/first-aid-library/immediate-first-aid1/dressings-and-bandages/
 */
export function prepareHumanBandageWrap(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanTasks.IWrapBandage>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const { roll, site, limb, path, seconds }: AutoMovieMotionHumanTasks.IWrapBandage = context.params;
  const timing: IAutoMovieResult<IAutoMovieMotionHumanPhases<"start" | "wrap" | "wrapped" | "end">, IAutoMovieMotionError, null> = AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "wrap", length: seconds, fixed: true },
        { name: "wrapped", length: 0, fixed: true },
      ],
    });
  if (!timing.success) return timing;
  const phases: IAutoMovieMotionHumanPhases<"start" | "wrap" | "wrapped" | "end"> = timing.value;
  const effector: IAutoMovieMotionHumanEffectorHeld = {
    type: "held",
    prop: roll,
    site,
  };
  const holder: ReturnType<typeof humanStrokeSideOf> = humanStrokeSideOf(context, effector);
  const base: IAutoMovieMotionHumanPreparedPart = AutoMovieMotionHumanBase.entered(context, { phases });
  if (!holder.success)
    return AutoMovieMotionHumanAuthoring.prepareResult(context, { phases, base, parts: [holder] });
  const held: ReturnType<typeof AutoMovieMotionHumanCustody.prepareCarry> = AutoMovieMotionHumanCustody.prepareCarry(context, {
    phases,
    prop: roll,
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
      // The hand that holds the roll keeps it round the limb.
      held,
      AutoMovieMotionHumanTrace.along(context, {
        phases,
        start: "wrap",
        end: "wrapped",
        frame: limb,
        effector,
        path,
      }),
    ],
    decisive: "wrapped",
    family: "wrapBandage",
    interrupts: prepareRepeatGripCut("wrapBandage"),
  }), timing);
}
