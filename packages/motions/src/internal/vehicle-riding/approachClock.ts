import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPhases,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanPhases } from "../../authoring/index";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";

/** Place the approach and retained contact on the action clock. */
export function approachClock<Cue extends string>(
  context: IAutoMovieMotionHumanActionContext,
  approach: number,
  duration: number,
  cue: Cue,
): IAutoMovieResult<IAutoMovieMotionHumanPhases<"start" | "end" | "approach" | Cue>, IAutoMovieMotionError, null> {
  const range: Parameters<typeof admitHumanNumericRange>[2] = { kind: "range", minimum: 0, maximum: null, unit: "s", open: "minimum" } as const;
  const opening: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("approach", approach, range);
  const held: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("duration", duration, range);
  if (!opening.success || !held.success)
    return {
      success: false, value: null,
      errors: [...(opening.success ? [] : opening.errors), ...(held.success ? [] : held.errors)],
    };
  return AutoMovieMotionHumanPhases.sequenceResult<"approach" | Cue>(context, {
    phases: [
      {
        name: "approach",
        length: opening.value,
        fixed: true,
      },
      {
        name: cue,
        length: held.value,
        fixed: true,
      },
    ],
  });
}
