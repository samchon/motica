import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";
import type { AutoMovieArchetypeArmour } from "../../weapons/AutoMovieArchetypeArmour";

/**
 * Geometrically impossible data remains an actionable producer refusal.
 */
export function refuseArmourProfile(
  kind: AutoMovieArchetypeArmour.Kind,
  reason: string,
): ReturnType<typeof refuseArchetypeOperation> {
  return refuseArchetypeOperation({
    kind: "parameter",
    archetype: "armour",
    axis: "measure",
    value: kind,
    feasible: null,
    reason,
    fix: "supply fitting dimensions compatible with the selected record and its real wall geometry",
  });
}
