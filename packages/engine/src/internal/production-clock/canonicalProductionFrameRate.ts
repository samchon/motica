import type { IAutoMovieProductionFrameRate } from "@automovie/interface";

import { admitProductionFrameRate } from "./admitProductionFrameRate";

/**
 * Reduce a frame rate in frames per second to its exact integer ratio.
 *
 * Scalars represent whole frame rates. A nonpositive scalar or term throws.
 */
export function canonicalProductionFrameRate(
  input: number | IAutoMovieProductionFrameRate,
): IAutoMovieProductionFrameRate {
  const checked: ReturnType<typeof admitProductionFrameRate> = admitProductionFrameRate(input, "$input");
  if (checked.success) return checked.value;
  throw new Error(checked.errors[0]!.reason);
}
