import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import type { AutoMovieMotionHumanApparatus } from "../../exercise/AutoMovieMotionHumanApparatus";
import type { ISupport } from "./ISupport";
import { SUPPORT } from "./SUPPORT";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";

/**
 * Settle onto two fixed gymnastics contacts and retain them.
 */
export function apparatusHold(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanApparatus.IHold>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const { apparatus, left, right, approach, hold, prefer }: AutoMovieMotionHumanApparatus.IHold =
    context.params;
  const support: ISupport = SUPPORT[apparatus];
  const entry: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("approach", approach, {
    kind: "range", minimum: 0, maximum: null, unit: "s", open: "minimum",
  });
  const dwell: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("hold", hold, {
    kind: "range", minimum: 0, maximum: null, unit: "s", open: "minimum",
  });
  if (!entry.success || !dwell.success) return {
    success: false,
    value: null,
    errors: [...(entry.success ? [] : entry.errors), ...(dwell.success ? [] : dwell.errors)],
  };
  const admitted: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"approach" | "supported" | "held">> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      {
        name: "approach",
        length: entry.value,
        event: false,
        fixed: true,
      },
      {
        name: "supported",
        length: dwell.value,
        fixed: true,
      },
      { name: "held", length: 0 },
    ],
  });
  if (!admitted.success) return admitted;
  const phases: IAutoMovieMotionHumanPhases<"start" | "approach" | "supported" | "held" | "end"> = admitted.value;
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: AutoMovieMotionHumanBase.hang(context, {
      phases,
      stances: [
        {
          time: "supported",
          holds: [
            {
              effector: { type: support.effector, side: "left" },
              target: left,
              kind: support.kind,
            },
            {
              effector: { type: support.effector, side: "right" },
              target: right,
              kind: support.kind,
            },
          ],
          ...(prefer === undefined ? {} : { prefer }),
        },
      ],
    }),
    parts: [],
    interrupts: support.interrupts,
    decisive: "supported",
  }), admitted);
}
