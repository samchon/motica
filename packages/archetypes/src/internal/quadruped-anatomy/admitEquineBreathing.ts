import type { AutoMovieArchetypeEquineBreathing } from "../../animals/AutoMovieArchetypeEquineBreathing";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";
import { EQUINE_BREATHING_REST_DEPTH } from "./EQUINE_BREATHING_REST_DEPTH";
import { EQUINE_BREATHING_REST_RATE } from "./EQUINE_BREATHING_REST_RATE";

/**
 * Admit the efforts: each a positive window from at least the rest rate and
 * depth, none overlapping.
 * @returns The efforts in start order or the refused effort's finding.
 */
export function admitEquineBreathing(
  archetype: string,
  efforts: readonly AutoMovieArchetypeEquineBreathing.IEffort[],
): AutoMovieArchetype.IAdmission<readonly AutoMovieArchetypeEquineBreathing.IEffort[]> {
  const sorted: AutoMovieArchetypeEquineBreathing.IEffort[] = [...efforts].sort(
    (
      p: AutoMovieArchetypeEquineBreathing.IEffort,
      q: AutoMovieArchetypeEquineBreathing.IEffort,
    ): number => p.from - q.from,
  );
  let last: number = -Infinity;
  for (const effort of sorted) {
    const fault: string | null =
      effort.duration <= 0
        ? "a recovery needs a positive window"
        : effort.rate < EQUINE_BREATHING_REST_RATE ||
            effort.depth < EQUINE_BREATHING_REST_DEPTH
          ? `a recovery starts at or above the rest rate ${EQUINE_BREATHING_REST_RATE} per minute and depth ${EQUINE_BREATHING_REST_DEPTH} m`
          : effort.from < last
            ? "recoveries do not overlap"
            : null;
    if (fault !== null)
      return refuseArchetypeOperation({
        kind: "parameter",
        archetype,
        axis: "efforts",
        value: effort.from,
        feasible: null,
        reason: fault,
        fix: "Give each effort a positive recovery from at least rest rate and depth, one after another.",
        location: { filmTime: effort.from },
      });
    last = effort.from + effort.duration;
  }
  return { success: true, value: sorted };
}
