import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanVariation,
  IAutoMovieMotionManner,
  IAutoMovieResult,
} from "@automovie/interface";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";


/**
 * The source of an action's variation.
 * Parameter context: The action's skill and series.
 * Parameter manner: The manner; its `variation` and `consistency` are read.
 * Returns: The source, `undefined` when variation is absent or zero, or a finding for an invalid share.
 */
export function motionHumanVariation(
  context: Pick<IAutoMovieMotionHumanActionContext, "skill" | "series">,
  manner: Pick<IAutoMovieMotionManner, "variation" | "consistency"> | undefined,
): IAutoMovieResult<IAutoMovieMotionHumanVariation.ISource | undefined, IAutoMovieMotionError, null> {
  const amount: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("manner.variation", manner?.variation ?? 0, {
    kind: "range", minimum: 0, maximum: 1, unit: "",
  });
  if (!amount.success) return amount;
  const variation: number = amount.value;
  if (variation === 0) return { success: true, value: undefined };
  const consistency: number | undefined = manner?.consistency;
  if (consistency !== undefined) {
    const admitted: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("manner.consistency", consistency, {
      kind: "range", minimum: 0, maximum: 1, unit: "",
    });
    if (!admitted.success) return admitted;
  }
  return { success: true, value: {
    skill:
      consistency === undefined
        ? context.skill
        : {
            ...context.skill,
            axes: {
              ...context.skill.axes,
              path: consistency,
              timing: consistency,
            },
          },
    variation,
    series: (key: string): IAutoMovieMotionHumanActionContext.ISeries =>
      context.series(`variation/${key}`),
  } };
}
