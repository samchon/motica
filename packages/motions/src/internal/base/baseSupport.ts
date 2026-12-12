import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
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
import { withContactWarnings } from "../partner-contact/withContactWarnings";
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
    const planned: IAutoMovieResult<ReturnType<typeof planSupport>, IAutoMovieMotionError, null> = readHumanValidation(context, () => planSupport(
      { ...context, params },
      undefined,
      false,
      eventsOf,
    ));
    if (!planned.success) return planned;
    const plan: ReturnType<typeof planSupport> = planned.value;
    if (!plan.success && plan.value === null) return { ...plan, value: null };
    const placed: ReturnType<typeof planSupport> = balance === undefined || !plan.success
      ? plan
      : withContactWarnings(supportBalance({ ...context, params: { balance } }, plan.value), plan);
    const based: ReturnType<typeof planSupport> = ends === undefined || !placed.success
      ? placed
      : { ...placed, value: { ...placed.value, base: ends } };
    const result: ReturnType<typeof placeHumanActionResult> = placeHumanActionResult(withContactWarnings(based, planned), context);
    if (!result.success && result.value === null) return { ...result, value: null };
    const motion: IHumanPlan = result.value!;
    return { ...result, value: { ...prepareHumanPlan(motion), end: motion.end } };
  }
  const support: IAutoMovieResult<ReturnType<typeof prepareHumanKeyedSupport<Instant>>, IAutoMovieMotionError, null> = readHumanValidation(context, () => prepareHumanKeyedSupport(context, props));
  return support.success ? support.value : support;
}
