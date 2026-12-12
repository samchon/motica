import type { IAutoMovieMotionError, IAutoMovieMotionHumanBase, IAutoMovieResult } from "@automovie/interface";

import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import type { IAdmittedSurfaceSwim } from "./IAdmittedSurfaceSwim";
import { admitSurfaceSwimWater } from "./admitSurfaceSwimWater";

/** Admit a stationary stroke on its declared water plane. */
export function admitSurfaceSwim({
  stroke,
  cycles: requested,
  water: declaredWater,
}: IAutoMovieMotionHumanBase.IMeasureSwim): IAutoMovieResult<IAdmittedSurfaceSwim, IAutoMovieMotionError, null> {
  const water: ReturnType<typeof admitSurfaceSwimWater> = admitSurfaceSwimWater(declaredWater);
  if (!water.success) return water;
  const falter: boolean = stroke === "falter";
  const cycles: ReturnType<typeof admitHumanNumericRange> =
    admitHumanNumericRange("cycles", requested ?? (falter ? 1 : 3), {
      kind: "range", minimum: 1, maximum: null, whole: true, unit: "",
    });
  if (!cycles.success) return cycles;
  if (falter) {
    const single: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("cycles", cycles.value, {
      kind: "range", minimum: 1, maximum: 1, unit: "",
    });
    if (!single.success) return single;
  }
  return { success: true, value: { cycles: cycles.value, water: water.value } };
}
