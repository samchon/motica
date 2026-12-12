import type { IAutoMovieArchetypeError } from "@automovie/interface";

import type { AutoMovieArchetypeQuadrupedLead } from "../../animals/AutoMovieArchetypeQuadrupedLead";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";

/**
 * Admit each authored length against the chosen neck and measure the grip.
 *
 * An unfixed dog cohort uses the shortest eligible neck. Without a usable
 * neck, the independent dimensions still have their lower bounds.
 */
export function admitQuadrupedLeadDimensions(
  tack: AutoMovieArchetypeQuadrupedLead.IParams,
  archetype: string,
  neck: number | undefined,
): AutoMovieArchetype.IAdmission<number> {
  const errors: IAutoMovieArchetypeError[] = [];
  for (const key of ["width", "thickness", "leadLength", "leadRadius"] as const) {
    const maximum: number | undefined = key === "width" ? neck : undefined;
    if (tack[key] <= 0 || (maximum !== undefined && tack[key] > maximum))
      errors.push(createArchetypeError({
        kind: "parameter",
        archetype,
        axis: "collar." + key,
        value: tack[key],
        feasible: { kind: "range", minimum: 0, maximum: maximum ?? null, unit: "m", open: "minimum" },
        reason: "Authored tack lengths must be positive and the collar must fit the actual neck",
        fix: "Supply positive lengths and shorten the collar to fit its neck",
      }));
  }
  if (tack.leadRadius > Number.MAX_VALUE / 2)
    errors.push(createArchetypeError({
      kind: "parameter",
      archetype,
      axis: "collar.leadRadius",
      value: tack.leadRadius,
      feasible: null,
      reason: "The lead diameter exceeds the representable grip aperture",
      fix: "Reduce the lead radius",
    }));
  return errors.length === 0
    ? { success: true, value: 2 * tack.leadRadius }
    : { success: false, value: null, errors };
}
