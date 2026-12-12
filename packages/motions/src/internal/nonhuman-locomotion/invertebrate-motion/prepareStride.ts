import { AutoMovieEngineMotionCycle } from "@automovie/engine";
import type { IAutoMovieMotionCycle } from "@automovie/interface";

import type { AutoMovieMotionInvertebrate } from "../../../legged/AutoMovieMotionInvertebrate";

/** Put prepared footfalls on the authored film clock. */
export function prepareStride(
  stride: Omit<IAutoMovieMotionCycle.ITime, "name" | "footfalls">,
  gait: AutoMovieEngineMotionCycle.IMetachronal,
): AutoMovieMotionInvertebrate.IStrideResult {
  const feet = AutoMovieEngineMotionCycle.metachronal(gait);
  const clock = AutoMovieEngineMotionCycle.prepareFromTime({
    ...stride,
    name: "stride",
    ...(feet.success ? { footfalls: feet.value } : {}),
  });
  const warnings = [...(feet.warnings ?? []), ...(clock.warnings ?? [])];
  if (!feet.success || !clock.success)
    return {
      success: false,
      value: null,
      errors: [
        ...(feet.success ? [] : feet.errors),
        ...(clock.success ? [] : clock.errors),
      ],
      warnings,
    };
  return { ...clock, warnings };
}
