import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeBed } from "../../furniture/AutoMovieArchetypeBed";
import type { BedConstructionHospitalContact } from "./BedConstructionHospitalContact";
import { drawBedConstruction } from "./drawBedConstruction";
import { hospitalCareBedConstruction } from "./hospitalCareBedConstruction";

/**
 * Build a wheeled hospital bed with its patient surface, side seats, and
 * siderails.
 */
export function hospitalBedConstruction(
  params: Omit<AutoMovieArchetypeBed.IParams, "kind">,
  seed?: number,
): AutoMovieArchetype.IConstruction<BedConstructionHospitalContact, AutoMovieArchetypeBed.Dimension> {
  const admitted = drawBedConstruction<BedConstructionHospitalContact>(
    "hospital",
    params,
    seed,
  );
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  hospitalCareBedConstruction(builder, d);
  return { success: true, value: builder.build(d.mass!) };
}
