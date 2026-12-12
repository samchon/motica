import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResult,
} from "@automovie/interface";

import type { prepareReadHumanStanceObservation } from "../foot-support/prepareReadHumanStanceObservation";
import type { IHumanChangeKey } from "../prepared-tracks/IHumanChangeKey";
import type { IInfluenceKeyTime } from "./IInfluenceKeyTime";

/**
 * Fit a change at each planted stance, reusing the posture already measured
 * for admission. A missing key cannot certify the interpolation across it.
 */
export function prepareHumanTrunkStanceKeys(
  times: readonly IInfluenceKeyTime[],
  stance: ReturnType<typeof prepareReadHumanStanceObservation>,
  measuredAt: number,
  measured: IAutoMovieMotionHumanPosture,
  change: (beneath: IAutoMovieMotionHumanPosture, t: number) => IAutoMovieMotionHumanPosture,
): IAutoMovieResult<IHumanChangeKey[], IAutoMovieMotionError, null> {
  const warnings: IAutoMovieMotionError[] = [];
  const errors: IAutoMovieMotionError[] = [];
  const keys: IHumanChangeKey[] = [];
  for (const key of times) {
    const sample: ReturnType<typeof stance> = key.time === measuredAt
      ? { success: true, value: measured }
      : stance(key.time);
    warnings.push(...(sample.warnings ?? []));
    if (!sample.success) {
      errors.push(...sample.errors);
      continue;
    }
    keys.push({ ...key, beneath: sample.value, changed: change(sample.value, key.time) });
  }
  return errors.length === 0
    ? { success: true, value: keys, warnings }
    : { success: false, value: null, errors, warnings };
}
