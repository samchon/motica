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

/**
 * Stage the running stitch and the needle hand's timed digit keys.
 *
 * @see https://extension.usu.edu/sanpete/files/Sewing_Curriculum_1.pdf#page=10
 */
export function prepareHumanSewStitch(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanTasks.ISewStitch>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const {
    needle, tip, fabric, ready, pierced, underFabric, emerged, drawn,
    insertSeconds, passSeconds, emergeSeconds, drawSeconds, side, digits,
  }: AutoMovieMotionHumanTasks.ISewStitch = context.params;
  const timing: IAutoMovieResult<IAutoMovieMotionHumanPhases<AutoMovieMotionHumanTasks.SewInstant>, IAutoMovieMotionError, null> = AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "insert", length: insertSeconds, fixed: true, event: false },
        { name: "pierced", length: passSeconds, fixed: true },
        { name: "underFabric", length: emergeSeconds, fixed: true },
        { name: "emerged", length: drawSeconds, fixed: true },
        { name: "drawn", length: 0, fixed: true },
      ],
    });
  if (!timing.success) return timing;
  const phases: IAutoMovieMotionHumanPhases<AutoMovieMotionHumanTasks.SewInstant> = timing.value;
  const base: IAutoMovieMotionHumanPreparedPart = AutoMovieMotionHumanBase.entered(context, { phases });
  const working: ReturnType<typeof AutoMovieMotionHumanCustody.prepareCarry> = AutoMovieMotionHumanCustody.prepareCarry(context, {
    phases,
    prop: needle,
    sides: [side],
    start: "start",
    end: "end",
  });
  if (!working.success)
    return AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base,
      parts: [working],
    });
  const ratio: (time: number) => number = phases.linear("start", "end");
  const trace: ReturnType<typeof AutoMovieMotionHumanTrace.along> =
    AutoMovieMotionHumanTrace.along(context, {
      phases,
      start: "start",
      end: "end",
      frame: fabric,
      effector: { type: "held", prop: needle, site: tip },
      path: {
        type: "polyline",
        points: [ready, pierced, underFabric, emerged, drawn],
      },
      ratios: [
        0,
        ratio(phases.time("pierced")),
        ratio(phases.time("underFabric")),
        ratio(phases.time("emerged")),
        1,
      ],
    });
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base,
    parts: [
      working,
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
    decisive: "pierced",
  }), timing);
}
