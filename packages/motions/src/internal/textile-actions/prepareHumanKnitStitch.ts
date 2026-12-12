import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type { IAutoMovieResult, IAutoMovieMotionError } from "@automovie/interface";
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
import type { AutoMovieMotionHumanTasks } from "../../tasks/AutoMovieMotionHumanTasks";
import { humanStrokeSideOf } from "../repeat-placement/humanStrokeSideOf";

/**
 * Stage the working needle relative to the resting needle's frame.
 *
 * @see https://media.craftyarncouncil.com/?q=node%2F313
 */
export function prepareHumanKnitStitch(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanTasks.IKnitStitch>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const {
    needle, tip, restingNeedle, ready, inserted, wrapped, drawn, slipped,
    insertSeconds, wrapSeconds, drawSeconds, slipSeconds, side, digits,
  }: AutoMovieMotionHumanTasks.IKnitStitch = context.params;
  const timing: IAutoMovieResult<IAutoMovieMotionHumanPhases<AutoMovieMotionHumanTasks.KnitInstant>, IAutoMovieMotionError, null> = AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "insert", length: insertSeconds, fixed: true, event: false },
        { name: "inserted", length: wrapSeconds, fixed: true },
        { name: "wrapped", length: drawSeconds, fixed: true },
        { name: "drawn", length: slipSeconds, fixed: true },
        { name: "slipped", length: 0, fixed: true },
      ],
    });
  if (!timing.success) return timing;
  const phases: IAutoMovieMotionHumanPhases<AutoMovieMotionHumanTasks.KnitInstant> = timing.value;
  const base: IAutoMovieMotionHumanPreparedPart = AutoMovieMotionHumanBase.entered(context, { phases });
  const working: ReturnType<typeof AutoMovieMotionHumanCustody.prepareCarry> = AutoMovieMotionHumanCustody.prepareCarry(context, {
    phases,
    prop: needle,
    sides: [side],
    start: "start",
    end: "end",
  });
  const carried: ReturnType<typeof AutoMovieMotionHumanCustody.prepareCarry>[] = [working];
  if (restingNeedle.type === "held") {
    const support: ReturnType<typeof humanStrokeSideOf> = humanStrokeSideOf(context, restingNeedle);
    carried.push(support.success
      ? AutoMovieMotionHumanCustody.prepareCarry(context, {
          phases,
          prop: restingNeedle.prop,
          sides: [support.value],
          start: "start",
          end: "end",
        })
      : support);
  }
  const resting: ReturnType<typeof AutoMovieMotionHumanCustody.prepareCarry> | undefined = carried[1];
  if (!working.success || resting?.success === false)
    return AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base,
      parts: !working.success && resting?.success === true
        ? [resting, working]
        : carried,
    });
  const ratio: (time: number) => number = phases.linear("start", "end");
  const trace: ReturnType<typeof AutoMovieMotionHumanTrace.along> =
    AutoMovieMotionHumanTrace.along(context, {
      phases,
      start: "start",
      end: "end",
      frame: restingNeedle,
      effector: { type: "held", prop: needle, site: tip },
      path: {
        type: "polyline",
        points: [ready, inserted, wrapped, drawn, slipped],
      },
      ratios: [
        0,
        ratio(phases.time("inserted")),
        ratio(phases.time("wrapped")),
        ratio(phases.time("drawn")),
        1,
      ],
    });
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base,
    parts: [
      ...carried,
      trace,
      // The fingers move on their own keys only when the author gives some;
      // without any, the grip holds as the carry set it.
      ...(!trace.success || digits.length === 0
        ? []
        : [
            AutoMovieMotionHumanHand.sequence(
              AutoMovieMotionHumanAuthoring.over(context, [trace.value]),
              { phases, side, prop: needle, keys: digits },
            ),
          ]),
    ],
    decisive: "drawn",
  }), timing);
}
