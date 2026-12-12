import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeMaterial } from "../../core/AutoMovieArchetypeMaterial";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";

/** Accepts a finite normal restitution ratio or returns null for omission. */
export function restitutionMaterialArchetype(
  material: AutoMovieArchetypeMaterial.Kind,
  explicit: number | undefined,
  archetype: string,
): AutoMovieArchetype.IAdmission<number | null> {
  if (explicit === undefined) return { success: true, value: null };
  if (explicit >= 0 && explicit <= 1) return { success: true, value: explicit };
  return refuseArchetypeOperation({
    kind: "parameter",
    archetype,
    axis: "restitution",
    value: explicit,
    feasible: { kind: "range", minimum: 0, maximum: 1, unit: "" },
    reason: `normal restitution for ${material} must be a ratio from zero through one`,
    fix: "give a measured or explicitly authored normal restitution in that interval",
  });
}
