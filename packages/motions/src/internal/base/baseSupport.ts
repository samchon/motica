import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IHumanPlan } from "../action-preparation/IHumanPlan";
import { placeHumanActionResult } from "../action-preparation/placeHumanActionResult";
import { prepareHumanPlan } from "../action-preparation/prepareHumanPlan";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { prepareHumanKeyedSupport } from "../locomotion/prepareHumanKeyedSupport";
import { supportBalance } from "../locomotion/supportBalance";
import { planSupport } from "../support-contacts/planSupport";

/**
 * Prepare a support part: authored stances planned, rebased and balanced, or a
 * keyed support.
 */
export function baseSupport<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.ISupport<Instant> | IAutoMovieMotionHumanBase.ISupportStances,
): IAutoMovieResult<
  IAutoMovieMotionHumanPreparedPart & { end?: number },
  IAutoMovieMotionError,
  (IAutoMovieMotionHumanPreparedPart & { end?: number }) | null
> {
  if ("stances" in props) {
    const { ends, balance, eventsOf, ...params } = props;
    const planned = readHumanValidation(context, () => planSupport(
      { ...context, params },
      undefined,
      false,
      eventsOf,
    ));
    if (!planned.success) return planned;
    const plan = planned.value;
    if (!plan.success && plan.value === null) return { ...plan, value: null };
    const placed = readHumanValidation(context, () => {
      const based: IAutoMovieMotionHumanActionPlan =
        ends === undefined || !plan.success ? plan.value! : { ...plan.value, base: ends };
      const balanced: IAutoMovieMotionHumanActionPlan = balance === undefined || !plan.success
        ? based
        : supportBalance({ ...context, params: { balance } }, based);
      return balanced;
    });
    if (!placed.success)
      return plan.success ? placed : { ...plan, value: null, errors: [...plan.errors, ...placed.errors] };
    const result: ReturnType<typeof placeHumanActionResult> = placeHumanActionResult(
      { ...plan, value: placed.value }, context,
    );
    if (!result.success && result.value === null) return { ...result, value: null };
    const motion: IHumanPlan = result.value!;
    return { ...result, value: { ...prepareHumanPlan(motion), end: motion.end } };
  }
  const support: IAutoMovieResult<ReturnType<typeof prepareHumanKeyedSupport<Instant>>, IAutoMovieMotionError, null> = readHumanValidation(context, () => prepareHumanKeyedSupport(context, props));
  return support.success ? support.value : support;
}
