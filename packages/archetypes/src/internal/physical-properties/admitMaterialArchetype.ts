import type { AutoMovieArchetypeMaterial } from "../../core/AutoMovieArchetypeMaterial";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";
import { MATERIAL_KINDS } from "./MATERIAL_KINDS";

/** Requires a recognized physical material name. */
export function admitMaterialArchetype(
  material: AutoMovieArchetypeMaterial.Kind | undefined,
  archetype: string,
): AutoMovieArchetype.IAdmission<AutoMovieArchetypeMaterial.Kind> {
  if (material !== undefined && MATERIAL_KINDS.includes(material))
    return { success: true, value: material };
  return refuseArchetypeOperation({
    kind: "parameter",
    archetype,
    axis: "material",
    value: material,
    feasible: {
      kind: "alternatives",
      values: [...MATERIAL_KINDS],
    },
    reason: "a body needs an explicitly declared physical material",
    fix: "declare the body's physical material; use composite for an actually mixed construction",
  });
}
