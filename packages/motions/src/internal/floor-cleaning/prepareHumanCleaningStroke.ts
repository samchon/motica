import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCustody,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedPart,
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
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import { prepareRepeatGripCut } from "../prop-custody/prepareRepeatGripCut";

/** Share the fixed world course across the entering shaft or handle grips. */
export function prepareHumanCleaningStroke(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanUtensilTasks.IFloorStroke>,
  family: "sweep" | "mop" | "vacuum",
  turn: "swept" | "pushed" | "forward",
  holders: readonly IAutoMovieMotionHumanCustody.IHolder<"start" | "stroke" | typeof turn | "recovered" | "end">[],
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const { tool, frame, ready, far, recovered, strokeSeconds, recoverSeconds } =
    context.params;
  for (const [axis, value] of [
    ["strokeSeconds", strokeSeconds],
    ["recoverSeconds", recoverSeconds],
  ] as const) {
    const duration: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(
      axis,
      value,
      { kind: "range", minimum: 0, maximum: null, unit: "s", open: "minimum" },
    );
    if (!duration.success)
      return humanValidationFailure(context, duration.errors);
  }
  const timed: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"stroke" | typeof turn | "recovered">> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "stroke", length: strokeSeconds, fixed: true },
        { name: turn, length: recoverSeconds, fixed: true },
        { name: "recovered", length: 0, fixed: true },
      ],
    });
  if (!timed.success) return timed;
  const phases: IAutoMovieMotionHumanPhases<"start" | "stroke" | typeof turn | "recovered" | "end"> =
    timed.value;
  const base: IAutoMovieMotionHumanPreparedPart =
    AutoMovieMotionHumanBase.entered(context, { phases });
  const prepared: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> =
    AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base,
      parts: [
        AutoMovieMotionHumanCustody.share(
          AutoMovieMotionHumanAuthoring.over(context, [base]),
          {
            phases,
            prop: tool,
            frame,
            holders,
            recourse: [],
            path: [
              { time: "start", pose: ready },
              { time: turn, pose: far },
              { time: "recovered", pose: recovered },
            ],
          },
        ),
      ],
      decisive: turn,
      family,
      interrupts: prepareRepeatGripCut(family),
    });
  const warnings: readonly IAutoMovieMotionError[] = [...(timed.warnings ?? []), ...(prepared.warnings ?? [])];
  return warnings.length === 0 ? prepared : { ...prepared, warnings };
}
