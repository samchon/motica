import type { AutoMovieArchetypeQuadrupedRestPlan } from "../../animals/AutoMovieArchetypeQuadrupedRestPlan";

/**
 * Copy both distal bar directions as radians in a single-turn chart.
 */
export function directionsQuadrupedRest(
  value: AutoMovieArchetypeQuadrupedRestPlan.IFoldedDirections,
): AutoMovieEnginePlanarSupport.IPreferredDistal {
  const a: number = value.thirdDegrees;
  const b: number = value.fourthDegrees;
  if (!Number.isFinite(a) || !Number.isFinite(b) || Math.abs(a) > 180 || Math.abs(b) > 180)
    throw new RangeError(
      "Rest distal directions require finite angles between -180 and 180 degrees",
    );
  return { third: (a * Math.PI) / 180, fourth: (b * Math.PI) / 180 };
}
import type { AutoMovieEnginePlanarSupport } from "@automovie/engine";

