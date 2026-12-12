import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";

/**
 * Preserve a physically impossible equipment-solid request as an ordinary
 * refusal.
 *
 * @param archetype Producer identity for an actionable physical refusal.
 * @param axis Equipment part or derived support identity.
 * @param value Original geometry and obstacle facts, without an invented
 *   feasible interval.
 * @param obstacle Interfering body-sphere identity.
 * @returns The obstacle and the authored geometry that failed clearance.
 */
export function refuseQuadrupedEquipmentSolid(
  archetype: string,
  axis: string,
  value: unknown,
  obstacle: string,
): IAutoMovieArchetypeError {
  return createArchetypeError({
    kind: "parameter",
    archetype,
    axis: `equipment.${axis}`,
    value,
    feasible: null,
    reason: `the real equipment must remain outside ${obstacle} with its authored clearance`,
    fix: "change the authored equipment dimensions or choose an explicitly compatible body reference",
  });
}
