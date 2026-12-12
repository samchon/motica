import type { IAutoMovieGaitTable } from "@automovie/interface";

import type { AutoMovieArchetypeQuadrupedGait } from "../../animals/AutoMovieArchetypeQuadrupedGait";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { refuseQuadrupedLocomotion } from "./refuseQuadrupedLocomotion";

/**
 * Admit a gait's landmark elevation, each coordinate from zero to one.
 * @param elevation The gait's elevation, if any.
 * @param axis The gait's refusal axis.
 * @returns The copied elevation field or the out-of-range coordinate.
 */
export function elevationQuadrupedGaitAdmission(
  elevation: IAutoMovieGaitTable.IPair | undefined,
  axis: string,
): AutoMovieArchetype.IAdmission<Pick<AutoMovieArchetypeQuadrupedGait.IGait, "elevation">> {
  if (elevation === undefined) return { success: true, value: {} };
  for (const end of ["fore", "hind"] as const)
    if (elevation[end] < 0 || elevation[end] > 1)
      return refuseQuadrupedLocomotion(
        `${axis}.elevation.${end}`,
        elevation,
        "supply a fraction from zero through one",
      );
  return { success: true, value: { elevation: { fore: elevation.fore, hind: elevation.hind } } };
}
