import { AutoMovieEngineMath } from "@automovie/engine";
import type { IAutoMovieArchetypeError, IAutoMovieVector3 } from "@automovie/interface";

import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import type { IEquineHeadClearanceSegment } from "./IEquineHeadClearanceSegment";

/**
 * Refuse an axial overlap of a moving bar with a bar that does not bear the
 * target; touching is clear.
 * @param archetype The equid's archetype id, for the refusal.
 * @param moving The head or neck bar.
 * @param other The forelimb bar.
 * @param point The reach target, for the refusal.
 * @returns The original overlap finding when the clearance is insufficient.
 */
export function requireClearEquineHeadClearance(
  archetype: string,
  moving: IEquineHeadClearanceSegment,
  other: IEquineHeadClearanceSegment,
  point: IAutoMovieVector3,
): IAutoMovieArchetypeError | undefined {
  const gap: number =
    AutoMovieEngineMath.segmentSegmentDistance(
      moving.from,
      moving.to,
      other.from,
      other.to,
    ) -
    moving.radius -
    other.radius;
  if (gap < 0)
    return createArchetypeError({
      kind: "parameter",
      archetype,
      axis: "target",
      value: point,
      feasible: null,
      reason: `the ${moving.id} reaches the target only through the ${other.id}, by ${-gap} m`,
      fix: "Place the target where the muzzle can reach it clear of the forelimbs.",
    });
  return undefined;
}
