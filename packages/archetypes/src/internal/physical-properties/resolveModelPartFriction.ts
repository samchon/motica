import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFriction } from "../../core/AutoMovieArchetypeFriction";
import { AutoMovieArchetypeMaterial } from "../../core/AutoMovieArchetypeMaterial";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/** Read the supported coefficient pair for the two declared contact surfaces. */
export function resolveModelPartFriction(
  material: AutoMovieArchetypeFriction.Material | null,
  archetype: string,
  label: string,
  part: string,
  surfaces: AutoMovieArchetype.IProps<string, string>["surfaces"],
  against: AutoMovieArchetypeFriction.Material,
): AutoMovieArchetype.IAdmission<AutoMovieArchetypeFriction.ICoefficients> {
  if (material === null)
    return refusedArchetypeConstruction([AutoMovieArchetypeFriction.undeclared(
      archetype,
      label,
      part,
      surfaces,
    )]);
  return AutoMovieArchetypeMaterial.friction(material, against, archetype);
}
