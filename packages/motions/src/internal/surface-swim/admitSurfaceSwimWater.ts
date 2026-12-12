import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Read the declared world water plane before admitting a base swim. */
export function admitSurfaceSwimWater(
  water: number | undefined,
): IAutoMovieResult<number, IAutoMovieMotionError, null> {
  if (water === undefined)
    return refuseHumanMotion({
      kind: "base",
      axis: "water",
      value: water,
      reason: "the swim has no declared water surface",
      fix: "give the water's height in world metres",
    });
  return { success: true, value: water };
}
