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
import { humanStrokeSideOf } from "../repeat-placement/humanStrokeSideOf";

/**
 * Stage a hoe's lowering, working pull and return above the bed.
 *
 * @see https://extension.umn.edu/gardening-minnesota/controlling-weeds-home-gardens
 */
export function prepareHumanHoeStroke(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanTasks.IHoeBed>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const {
    hoe, blade, bed, raised, bite, pullEnd, lifted, lowerSeconds,
    pullSeconds, liftSeconds,
  }: AutoMovieMotionHumanTasks.IHoeBed = context.params;
  const timing: IAutoMovieResult<IAutoMovieMotionHumanPhases<
    "start" | "bite" | "pullEnd" | "lifted" | "end" | "lower"
  >, IAutoMovieMotionError, null> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      { name: "lower", length: lowerSeconds, fixed: true, event: false },
      { name: "bite", length: pullSeconds, fixed: true },
      { name: "pullEnd", length: liftSeconds, fixed: true },
      { name: "lifted", length: 0, fixed: true },
    ],
  });
  if (!timing.success) return timing;
  const phases: IAutoMovieMotionHumanPhases<
    "start" | "bite" | "pullEnd" | "lifted" | "end" | "lower"
  > = timing.value;
  const ratio: (time: number) => number = phases.linear("start", "end");
  const effector: IAutoMovieMotionHumanEffectorHeld = {
    type: "held",
    prop: hoe,
    site: blade,
  };
  const holder: ReturnType<typeof humanStrokeSideOf> = humanStrokeSideOf(context, effector);
  const base: IAutoMovieMotionHumanPreparedPart = AutoMovieMotionHumanBase.entered(context, { phases });
  if (!holder.success)
    return AutoMovieMotionHumanAuthoring.prepareResult(context, { phases, base, parts: [holder] });
  const held: ReturnType<typeof AutoMovieMotionHumanCustody.prepareCarry> = AutoMovieMotionHumanCustody.prepareCarry(context, {
    phases,
    prop: hoe,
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
      // The hand that holds the hoe keeps it through the draw.
      held,
      AutoMovieMotionHumanTrace.along(context, {
        phases,
        start: "start",
        end: "end",
        frame: bed,
        effector,
        path: { type: "polyline", points: [raised, bite, pullEnd, lifted] },
        ratios: [
          0,
          ratio(phases.time("bite")),
          ratio(phases.time("pullEnd")),
          1,
        ],
      }),
    ],
    decisive: "bite",
  }), timing);
}
