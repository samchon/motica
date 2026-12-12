import type {
  IAutoMovieProductionFrameRate,
  IAutoMovieResolveProductionFrameRate,
} from "@automovie/interface";

import { prepareProductionFrameRate } from "./prepareProductionFrameRate";

/**
 * Resolve the exact ratio carried by a production frame rate.
 *
 * With an exact rate, `fps` must equal its quotient as a double. Without one,
 * `fps` must be a positive whole rate.
 */
export function resolveProductionFrameRate(
  props: IAutoMovieResolveProductionFrameRate.IProps,
): IAutoMovieProductionFrameRate {
  const checked: ReturnType<typeof prepareProductionFrameRate> = prepareProductionFrameRate(props, "$input");
  if (checked.success) return checked.value;
  throw new Error(checked.errors[0]!.reason);
}
