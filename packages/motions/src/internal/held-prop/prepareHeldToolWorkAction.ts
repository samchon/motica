import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { defineHumanCuts } from "../action-cuts/defineHumanCuts";
import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanCustody,
  AutoMovieMotionHumanHand,
  AutoMovieMotionHumanPhases,
} from "../../authoring";
import type { AutoMovieMotionHumanHeldTool } from "../../handling/AutoMovieMotionHumanHeldTool";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";

/** Prepare actuation and return while preserving the displayed tool grip. */
export function prepareHeldToolWorkAction(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanHeldTool.IWorkHeld>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const { tool, side, by, position, squeeze, dwell, release } =
    context.params;
  const approach: ReturnType<typeof admitHumanNumericRange> | undefined = position === undefined
    ? undefined
    : admitHumanNumericRange("position.seconds", position.seconds, {
      kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "s",
    });
  if (approach?.success === false) return approach;
  const clock: IAutoMovieResult<IAutoMovieMotionHumanPhases<
    "start" | "approach" | "squeeze" | "actuated" | "release" | "end"
  >, IAutoMovieMotionError, null> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      {
        name: "approach",
        length: approach?.value ?? 0,
        fixed: true,
        event: false,
      },
      { name: "squeeze", length: squeeze, fixed: true },
      { name: "actuated", length: dwell, fixed: true },
      { name: "release", length: release, fixed: true },
    ],
  });
  if (!clock.success) return withContactWarnings(clock, approach);
  const phases: IAutoMovieMotionHumanPhases<
    "start" | "approach" | "squeeze" | "actuated" | "release" | "end"
  > = clock.value;
  const custody: ReturnType<typeof AutoMovieMotionHumanCustody.move> =
    position === undefined
      ? AutoMovieMotionHumanCustody.prepareCarry(context, {
          phases,
          prop: tool,
          sides: [side],
          start: "start",
          end: "end",
        })
      : AutoMovieMotionHumanCustody.move(context, {
          phases,
          prop: tool,
          lead: side,
          frame: position.frame,
          path: [{ time: "squeeze", pose: position.pose }],
          ...(position.recourse === undefined ? {} : { recourse: position.recourse }),
          ...(position.upright === undefined ? {} : { upright: position.upright }),
        });
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    parts: [
      custody,
      ...(custody.success ? [AutoMovieMotionHumanHand.driveHeld(context, {
        phases,
        prop: tool,
        side,
        by,
        start: "squeeze",
        time: "actuated",
        holdEnd: "release",
        end: "end",
      })] : []),
    ],
    family: "workHeld",
    decisive: "actuated",
    interrupts: defineHumanCuts({
      rows: [
        {
          target: "workHeld",
          window: { start: 1, end: 1 },
          keep: ["grip"],
        },
      ],
    }),
  }), approach, clock);
}
