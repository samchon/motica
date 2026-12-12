import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPreparedLimb,
} from "@automovie/interface";

import type { IHumanBeneathLimbKey } from "./IHumanBeneathLimbKey";
import type { IHumanBeneathLimbKeys } from "./IHumanBeneathLimbKeys";
import type { IHumanLimbKey } from "./IHumanLimbKey";
import { prepareFitHumanBeneathKey } from "./prepareFitHumanBeneathKey";
import { prepareHumanLimbTrackResult } from "./prepareHumanLimbTrackResult";

/**
 * A limb track whose keys are each fitted once on the body beneath at that key,
 * taking the swivel the part beneath holds there unless the goal declares a
 * pole.
 */
export function prepareHumanBeneathLimbTrack(
  context: IAutoMovieMotionHumanActionContext,
  props: Omit<IHumanBeneathLimbKeys, "keys">,
): (
  keys: readonly IHumanBeneathLimbKey[],
) => IAutoMovieResult<IAutoMovieMotionHumanPreparedLimb, IAutoMovieMotionError, null> {
  const fit: ReturnType<typeof prepareFitHumanBeneathKey> = prepareFitHumanBeneathKey(context, props);
  return (
    keys: readonly IHumanBeneathLimbKey[],
  ): ReturnType<typeof prepareHumanLimbTrackResult> => {
    const fitted: IHumanLimbKey[] = [];
    const warnings: IAutoMovieMotionError[] = [];
    const errors: IAutoMovieMotionError[] = [];
    for (const key of keys) {
      const sample: ReturnType<typeof fit> = fit(key);
      warnings.push(...(sample.warnings ?? []));
      if (sample.success) fitted.push(sample.value);
      else errors.push(...sample.errors);
    }
    if (errors.length !== 0) return { success: false, value: null, errors, warnings };
    return withContactWarnings(prepareHumanLimbTrackResult({
      start: props.start,
      end: props.end,
      ...(props.weight === undefined ? {} : { weight: props.weight }),
      body: context.body,
      limb: props.limb,
      ...(props.input === undefined ? {} : { input: props.input.name }),
      keys: fitted,
      ...(context.work === undefined ? {} : { work: context.work }),
      command: props.command,
    }), { warnings });
  };
}
