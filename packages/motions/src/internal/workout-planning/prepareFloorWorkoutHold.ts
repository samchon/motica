import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPhases,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import type { AutoMovieMotionHumanWorkout } from "../../exercise/AutoMovieMotionHumanWorkout";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { prepareHumanSupportedAction } from "../base/prepareHumanSupportedAction";

/** Fit the staged plank or downward dog to its four named contacts. */
export function prepareFloorWorkoutHold(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanWorkout.IFloorHold>,
): ReturnType<typeof prepareHumanSupportedAction> {
  const { kind, approach, hold, palms, feet }: AutoMovieMotionHumanWorkout.IFloorHold = context.params;
  for (const [axis, value, unit] of [["approach", approach, "s"], ["hold", hold, "s"]] as const) {
    const admitted: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(axis, value, {
      kind: "range", minimum: 0, maximum: null, unit, open: "minimum",
    });
    if (!admitted.success) return admitted;
  }
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"start" | "settle" | "supported" | "held" | "end">> = AutoMovieMotionHumanPhases.sequenceResult<"start" | "settle" | "supported" | "held" | "end">(context, {
    phases: [
      {
        name: "settle",
        length: approach,
        event: false,
        fixed: true,
      },
      {
        name: "supported",
        length: hold,
        fixed: true,
      },
      { name: "held", length: 0 },
    ],
  });
  if (!clock.success) return clock;
  const phases: IAutoMovieMotionHumanPhases<"start" | "settle" | "supported" | "held" | "end"> = clock.value;
  const point: "toe" | "sole" = kind === "plank" ? "toe" : "sole";
  return withContactWarnings(prepareHumanSupportedAction(
    context,
    phases,
    AutoMovieMotionHumanBase.support(context, {
      phases,
      contacts: [
        {
          effector: { type: "hand", side: "left", surface: "palm" },
          target: palms.left,
        },
        {
          effector: { type: "hand", side: "right", surface: "palm" },
          target: palms.right,
        },
        { effector: { type: "foot", side: "left", point }, target: feet.left },
        {
          effector: { type: "foot", side: "right", point },
          target: feet.right,
        },
      ],
      ends: "leaning",
    }),
    (base: IAutoMovieMotionHumanPreparedPart): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> => AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base,
      parts: [],
      decisive: "supported",
      interrupts: {},
    }),
  ), clock);
}
